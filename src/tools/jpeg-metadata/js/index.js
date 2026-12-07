import { getById, createElem } from '#utils/dom.js';
import { downloadBlob } from '#utils/download.js';
import { IFD, EXIF_IMAGE_TAG, EXIF_TAG, TAG_NAMES } from './exif/constants.js';
import { INSPECT_GROUPS } from './exif/definitions.js';
import { createExifDisplayModel, inspectExif, getOrientation } from './exif/inspector.js';
import { previewExifEntry } from './exif/formatter.js';
import { inspectMpf } from './mpf/inspector.js';
import { MP_TYPE_NAMES } from './mpf/definitions.js';
import { formatAspectRatio, getDisplayDimensions } from './image-geometry.js';
import { MAX_FILE_BYTES, MAX_FILE_MEGABYTE, parseJpeg } from './jpeg-parser.js';
import { cleanedFilename, cleanJpeg, orientationWarning } from './jpeg-cleaner.js';
import { collectImageReferences, createThumbnailPreview } from './images.js';

// 表示上限数
const LIST_VIEW_LIMIT = 100;

const get = (id) => getById(`jpeg-${id}`, document);
const node = (tag, value) => createElem(tag, value, document);

/**
 * enロケールで数値をフォーマットし、末尾に ' bytes' を付与する。
 *
 * @param {number} size - データサイズ
 * @return {`${string} bytes`}
 */
const formatBytes = (size) => `${size.toLocaleString('en')} bytes`;

const fileInput   = get('file');
const fileStatus  = get('file-status');
const fileInfo    = get('file-info');
const fileDetails = get('file-details');
const preview     = get('preview');
const structure   = get('structure');
const issues      = get('issues');
const inspect     = get('inspect');
const gps         = get('gps');
const otherTags   = get('other-tags');
const segments    = get('segments');
const mpfDetails  = get('mpf');
const options     = get('options');
const cleanButton = get('clean');
const download    = get('download');
const result      = get('result');
const cleanStatus = get('clean-status');
const orientation = get('orientation');

let revision = 0;
let input;
let output;
let previewUrl;

/**
 * サムネイル表示をクリアする。
 */
function clearPreview(){
    preview.hidden = true;
    preview.removeAttribute('src');

    if(previewUrl){
        document.defaultView.URL.revokeObjectURL(previewUrl);

        previewUrl = undefined;
    }
}

/**
 * 埋め込みサムネイルを試し、最後に元JPEGを使う。Orientationはブラウザーが適用する。
 *
 * @param {File} file - 選択したJPEG。
 * @param {Uint8Array} bytes - 選択したJPEGの読み取り済みデータ。
 * @param {import('./exif/inspector.js').ExifInspection[]} inspections - Exif APP1ごとの解析結果。
 * @param {import('./images.js').ImageReference[]} images - サイズ順の画像参照。
 * @param {number|undefined} primaryOrientation - 主画像の向き。
 * @param {number} current - 選択時のリビジョン。
 * @returns {Promise<void>}
 */
async function showPreview(file, bytes, inspections, images, primaryOrientation, current){
    for(const image of [...images, null]){
        try{
            const jpeg = (image)
                // サムネイルイメージがあればそれを使用
                ? createThumbnailPreview(file, bytes, image, inspections, primaryOrientation)
                // 無ければ主画像を使用
                : file.slice(0, file.size, 'image/jpeg');

            previewUrl = document.defaultView.URL.createObjectURL(jpeg);

            preview.src = previewUrl;

            await preview.decode();

            if(revision === current){
                preview.alt = (image)
                    ? `Embedded ${(image.source === 'exif') ? 'Exif' : 'MPF'} thumbnail`
                    : 'Preview of the selected JPEG';

                preview.hidden = false;
            }

            // 解決したのでループを抜けて終了する
            return;
        } catch(e){
            if(revision !== current){
                return;
            }

            clearPreview();
        }
    }
}

/**
 * ラベル・値を分離し、dt/ddタグに変換する。
 *
 * @param container
 * @param entries
 */
function facts(container, entries){
    container.replaceChildren(...entries.flatMap(([label, value]) => [node('dt', label), node('dd', value)]));
}

/**
 * ラベル・参照元・値を分離し、同じマーカー内のタグを追いやすくする。
 *
 * @param container
 * @param entries
 */
function inspectionFacts(container, entries){
    container.replaceChildren(...entries.flatMap(({ label, source, value, marker, kind, offset }) => {
        const term     = node('dt');
        const badge    = node('span', source);
        const location = node('span', `${marker}${(kind) ? ' ('+ kind +')' : ''} offset: ${offset} bytes`);

        badge.className    = 'badge';
        location.className = 'jpeg-field-offset';

        term.append(node('span', label), badge, location);

        return [term, node('dd', value)];
    }));
}

function renderExifGroups(fieldsByTag){
    const groups = INSPECT_GROUPS.map(({ label, tags }) => ({
        label,
        entries: tags.flatMap(([source, tag]) => {
            const key     = `${source}:${tag}`;
            const entries = fieldsByTag.get(key) ?? [];

            fieldsByTag.delete(key);

            return entries;
        }),
    }));

    groups.push({ label: 'Other Exif fields', entries: [...fieldsByTag.values()].flat() });

    const sections = [];

    let remaining = LIST_VIEW_LIMIT;

    for(const { label, entries } of groups){
        if(remaining === 0){
            break;
        }
        if(entries.length === 0){
            continue;
        }

        const visible = entries.slice(0, remaining);
        const section = node('section');
        const list    = node('dl');

        section.className = 'jpeg-exif-group';
        list.className    = 'jpeg-facts jpeg-facts-divided jpeg-inspection-fields';

        inspectionFacts(list, visible);

        section.append(node('h3', label), list);
        sections.push(section);

        remaining -= visible.length;
    }

    get('exif-fields').replaceChildren(...sections);
}

function mode(){
    return options.querySelector('input:checked').value;
}

function clearOutput(){
    output = undefined;

    download.hidden = true;
    result.hidden = true;
    result.replaceChildren();

    cleanStatus.textContent = '';
}

function updateOrientation(){
    orientation.textContent = (mode() === 'metadata')
        ? input?.orientation ?? ''
        : '';
    orientation.hidden = (!orientation.textContent);
}

/**
 * インスペクションのレンダリングをする。
 *
 * @param {import('./jpeg-parser.js').JpegInspection} jpeg
 * @param {import('./exif/exif-inspector.js').ExifInspection[]} inspections
 * @param {ReturnType<typeof inspectMpf>} mpf
 */
function renderInspection(jpeg, inspections, mpf){
    const fieldsByTag = new Map();
    const coordinates = [];
    const notes       = [];
    const rawTags     = [];
    const opaque      = new Set();

    let fieldCount = 0;
    let gpsCount   = 0;
    let incomplete = false;

    for(const { exif, segment, error } of inspections){
        if(error){
            incomplete = true;

            if(notes.length < 8){
                notes.push(`Exif at byte ${segment.offset}: ${error}`);
            }

            continue;
        }

        if(exif.directories.has(IFD.GPS)){
            gpsCount++;
        }

        if(exif.directories.has(IFD.THUMBNAIL)){
            opaque.add('IFD1 / possible thumbnail');
        }
        if(exif.directories.get(IFD.EXIF)?.has(EXIF_TAG.MakerNote)){
            opaque.add('MakerNote');
        }
        if(exif.directories.get(IFD.PRIMARY)?.has(EXIF_IMAGE_TAG.SubIFDs)){
            opaque.add('additional SubIFDs');
        }

        if(exif.issues.length && notes.length < 8){
            const locations = exif.issueRanges.slice(0, 4).map(
                ({ issue, start, end }) => `${issue} at TIFF offset ${start} (${end - start} B)`
            );

            if(exif.issueRanges.length > locations.length){
                locations.push(`${exif.issueRanges.length - locations.length} more affected range(s)`);
            }

            const makerNote = exif.directories.get(IFD.EXIF)?.get(EXIF_TAG.MakerNote);

            if(makerNote){
                locations.push(`MakerNote value at TIFF offset ${makerNote.dataOffset} (${makerNote.data.length} B)`);
            }

            notes.push(`Exif at JPEG byte ${segment.offset}: ${locations.join('; ')}.`);
        }

        const display = createExifDisplayModel(exif);

        const location = {
            marker: segment.name,
            kind: segment.kind,
            offset: segment.offset,
        };

        for(const field of display.fields){
            const key = `${field.source}:${field.tag}`;
            if(!fieldsByTag.has(key)){
                fieldsByTag.set(key, []);
            }
            fieldsByTag.get(key).push({ ...field, ...location });
        }

        fieldCount += display.fields.length;

        coordinates.push(...display.gpsFields
            .slice(0, LIST_VIEW_LIMIT - coordinates.length)
            .map((field) => ({ ...field, ...location }))
        );

        // 未定義タグ
        for(const { source, tag } of display.otherTags){
            if(rawTags.length >= LIST_VIEW_LIMIT){
                break;
            }

            const entry = exif.directories.get(source).get(tag);
            const { typeName, value } = previewExifEntry(entry, exif.little, source);

            const id = `0x${tag.toString(16).padStart(4, '0')}`;

            const item         = node('li');
            const details      = node('dl');
            const content      = node('div');
            const valueDetails = node('dl');
            const heading      = node('div');
            const tagId        = node('code', id);
            const badge        = node('span', source);

            details.className      = 'jpeg-facts';
            content.className      = 'ifd-tag-content';
            valueDetails.className = 'jpeg-facts ifd-tag-value';
            heading.className      = 'ifd-tag-heading';
            badge.className        = 'ifd-tag-source badge';

            facts(details, [
                ['Type and size', `${typeName} × ${entry.count} · ${entry.data.length} Byte(s)`],
                [`JPEG ${segment.name}${(segment.kind) ? ' ('+ segment.kind +')' : ''} offset`, String(segment.offset)],
                ['TIFF value offset', String(entry.dataOffset)]
            ]);
            facts(valueDetails, [['Value', value || '(empty)']]);

            const name = TAG_NAMES[source]?.get(tag);

            heading.append(tagId);
            if(name){
                heading.append(node('strong', name));
            }
            heading.append(badge);

            content.append(details, valueDetails);

            item.append(heading, content);

            rawTags.push(item);
        }
    }

    // サマリー
    const summary = [
        (inspections.length) ? `${inspections.length} Exif segment(s).` : 'No Exif segments.',
        (gpsCount) ? `GPS directory found in ${gpsCount} segment(s).` : ((incomplete) ? 'GPS presence could not be determined.' : 'No Exif GPS directory detected.'),
        ([fieldCount, coordinates.length, rawTags.length].some((count) => count >= LIST_VIEW_LIMIT)) ? `Tag display is limited to ${LIST_VIEW_LIMIT} entries per list.` : '',
        (opaque.size) ? `Detected without decoding: ${[...opaque].join(', ')}.` : ''
    ].filter(Boolean);

    get('exif-summary').textContent = summary.join(' ');

    renderExifGroups(fieldsByTag);
    inspectionFacts(get('gps-fields'), coordinates);

    gps.hidden = (!coordinates.length);

    get('tag-list').replaceChildren(...rawTags);

    otherTags.hidden = (!rawTags.length);

    const rows = document.createDocumentFragment();

    // セグメント
    for(const { name, offset, end, kind } of jpeg.segments){
        const row = node('tr');

        for(const value of [name, String(offset), String(end - offset), kind || "—"]){
            row.append(node('td', value));
        }

        rows.append(row);
    }

    get('segment-rows').replaceChildren(rows);

    if(mpf?.error){
        notes.push(mpf.error);
    } else if(mpf){
        const { entries, base, offset } = mpf;
        const displayed = entries.slice(0, LIST_VIEW_LIMIT);
        const summary   = [`APP2 at JPEG byte ${offset}. MP header at byte ${base}. ${entries.length} indexed image(s).`];

        if(displayed.length < entries.length){
            summary.push(`Showing the first ${displayed.length} entries.`);
        }

        get('mpf-summary').textContent = summary.join(' ');

        const tableRows = [];
        const mobileItems = [];

        for(const entry of displayed){
            const type = `0x${entry.type.toString(16).padStart(6, '0')}`;
            const name = MP_TYPE_NAMES.get(entry.type);

            const details = [
                (entry.format === 0) ? 'JPEG' : `Unknown format (${entry.format})`,
                (entry.representative) ? 'Representative' : '',
                (entry.dependentParent) ? 'Dependent parent' : '',
                (entry.dependentChild) ? 'Dependent child' : '',
                ...entry.issues
            ].filter(Boolean).join(' · ');

            const number = (entry.number === 1) ? '1 (first)' : String(entry.number);
            const fields = [
                ['MP type', name ?? type],
                ['MP offset', String(entry.dataOffset)],
                ['File offset', String(entry.start)],
                ['Bytes', String(entry.size)],
                ['Dependencies', entry.dependencies.filter(Boolean).join(', ') || '—'],
                ['Details', details],
            ];

            // PC用 (Table)
            {
                const row = node('tr');
                row.append(node('td', number));

                for(const [, value] of fields){
                    row.append(node('td', value));
                }

                tableRows.push(row);

                get('mpf-rows').replaceChildren(...tableRows);
            }

            // SP用 (List)
            {
                const item   = node('li');
                const values = node('dl');

                values.className = 'jpeg-facts';
                facts(values, fields);

                item.append(node('h3', `Image ${number}`), values);

                mobileItems.push(item);

                get('mpf-list').replaceChildren(...mobileItems);
            }
        }

        mpfDetails.hidden = false;

        const affected = entries.filter(({ issues }) => issues.length).length;

        if(affected){
            notes.push(`MPF: ${affected} image(s) have range or dependency issues. See MPF images for details.`);
        }
    }

    if(jpeg.restrictions.length){
        notes.unshift(`Cleanup unavailable: ${jpeg.restrictions.join(', ')}.`);
    }

    get('issue-list').replaceChildren(...notes.map((note) => node('li', note)));

    issues.hidden    = (!notes.length);
    structure.hidden = false;
    inspect.hidden   = false;
}

fileInput.addEventListener('change', async () => {
    const current = ++revision;
    const file    = fileInput.files[0];

    input = undefined;

    clearOutput();
    clearPreview();

    structure.hidden = true;
    issues.hidden    = true;
    inspect.hidden   = true;

    gps.open       = false;
    otherTags.open = false;
    segments.open  = true;
    mpfDetails.open = true;
    mpfDetails.hidden = true;

    for(const id of [
        'file-info', 'issue-list',
        'exif-summary', 'exif-fields',
        'gps-fields',
        'tag-list', 'segment-rows',
        'mpf-summary', 'mpf-rows', 'mpf-list'
    ]){
        get(id).replaceChildren();
    }

    options.disabled     = true;
    cleanButton.disabled = true;

    updateOrientation();

    fileDetails.hidden = (!file);

    if(!file){
        fileStatus.textContent = 'Choose a JPEG to inspect.';

        return;
    }

    const details = [
        ['Name', file.name],
        ['File size', formatBytes(file.size)]
    ];

    facts(fileInfo, details);

    if(file.size > MAX_FILE_BYTES){
        fileStatus.textContent = `File too large. Choose a JPEG of ${MAX_FILE_MEGABYTE} MiB or less.`;

        return;
    }

    fileStatus.textContent = 'Reading JPEG…';

    let bytes;

    try{
        bytes = new Uint8Array(await file.arrayBuffer());
    } catch(e){
        if(revision === current){
            fileStatus.textContent = 'The selected file could not be read.';
        }

        return;
    }

    if(revision !== current){
        return;
    }

    try{
        const jpeg            = parseJpeg(bytes);
        const exifInspections = inspectExif(bytes, jpeg);
        const mpfInspections  = inspectMpf(bytes, jpeg);
        const { width, height } = jpeg;

        // 主画像の回転状態を取得
        const primaryOrientation = getOrientation(exifInspections);

        const display = getDisplayDimensions(width, height, primaryOrientation);

        const dimensions = (w, h) => `${w} × ${h} px (${formatAspectRatio(w, h)})`;

        facts(fileInfo, [
            ...details,
            ['Format', 'JPEG'],
            ['Display dimensions', dimensions(display.width, display.height)],
            ...(
                (display.width !== width || display.height !== height)
                    ? [['Stored dimensions', dimensions(width, height)]]
                    : []
            ),
        ]);

        renderInspection(jpeg, exifInspections, mpfInspections);

        input = {
            bytes,
            name: file.name,
            orientation: orientationWarning(exifInspections),
        };

        updateOrientation();

        fileStatus.textContent = (jpeg.restrictions.length)
            ? 'JPEG markers inspected. See Issues for cleanup restrictions.'
            : 'JPEG marker structure inspected.';

        const flag = Boolean(jpeg.restrictions.length);

        options.disabled     = flag;
        cleanButton.disabled = flag;

        const images = collectImageReferences(exifInspections, mpfInspections);

        void showPreview(file, bytes, exifInspections, images, primaryOrientation, current);
    } catch(e){
        fileStatus.textContent = `JPEG inspection failed. ${e.message}`;
    }
});

options.addEventListener('change', () => {
    clearOutput();
    updateOrientation();
});

cleanButton.addEventListener('click', async () => {
    if(!input || cleanButton.disabled){
        return;
    }

    const current      = revision;
    const selectedMode = mode();

    clearOutput();

    options.disabled = cleanButton.disabled = true;
    cleanStatus.textContent = 'Preparing and verifying JPEG…';

    // 同期的なバイナリ処理の前に処理状態の描画を許可
    await new Promise((resolve) => setTimeout(resolve, 0));

    if(revision !== current){
        return;
    }

    try{
        const cleaned = cleanJpeg(input.bytes, selectedMode);

        if(!cleaned.bytes){
            cleanStatus.textContent = 'No matching metadata found. No new file was created.';

            return;
        }

        output = {
            blob: new Blob([cleaned.bytes], { type: 'image/jpeg' }),
            name: cleanedFilename(input.name)
        };

        const entries = [
            ['Download name', output.name],
            ['Original size', formatBytes(input.bytes.length)],
            ['Cleaned size', formatBytes(cleaned.bytes.length)],
            ['Removed', [...cleaned.removed].map(([kind, count]) => `${kind} × ${count}`).join(', ')],
            ['Retained metadata', cleaned.retained.join(', ') || 'None identified']
        ];

        if(cleaned.warning){
            entries.push(['Warning', cleaned.warning]);
        }

        facts(result, entries);

        result.hidden   = false;
        download.hidden = false;

        cleanStatus.textContent = 'Cleaned JPEG verified. Compressed scans are unchanged.';
    } catch(e){
        cleanStatus.textContent = `Cleanup stopped. ${e.message}`;
    } finally{
        options.disabled = cleanButton.disabled = false;
    }
});

download.addEventListener('click', () => {
    if(!output){
        return;
    }

    try{
        downloadBlob(output.blob, output.name);
    } catch(e){
        cleanStatus.textContent = 'The browser could not start the download.';
    }
});

fileInput.disabled = false;
