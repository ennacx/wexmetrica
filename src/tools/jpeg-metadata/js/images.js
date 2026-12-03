import { BIG_ENDIAN_BYTE_ORDER } from './tiff/constants.js';
import { MPF_ENTRY_TAG } from './mpf/constants.js';
import { IFD, EXIF_ORIENTATION_TAG } from './exif/constants.js';
import { getOrientation, inspectExif, readOrientation } from './exif/inspector.js';
import { parseJpeg } from './jpeg-parser.js';

/**
 * @typedef {object} ImageReference
 * @property {'exif' | 'mpf-vga' | 'mpf-fhd'} source - 画像の参照元。
 * @property {'thumbnail'} role - 画像の用途。
 * @property {number} offset - ファイル先頭からのバイト位置。
 * @property {number} length - 画像データのバイト数。
 */

/**
 * @param {import('./exif/inspector.js').ExifInspection[]} exifInspections
 * @param {ReturnType<typeof import('./mpf/inspector.js').inspectMpf>} mpfInspections
 * @returns {ImageReference[]} ファイルごとのサムネイル参照。最小の画像を先頭に並べる。
 */
export function collectImageReferences(exifInspections, mpfInspections){
    /** @type {ImageReference[]} */
    const images = [];

    for(const { thumbnail } of exifInspections){
        if(thumbnail){
            images.push(thumbnail);
        }
    }

    for(const entry of mpfInspections?.entries ?? []){
        if(entry.number === 1 || entry.format !== 0 || entry.issues.length){
            continue;
        }

        if(entry.type === MPF_ENTRY_TAG.LargeThumbnailVGA){
            images.push({ source: 'mpf-vga', role: 'thumbnail', offset: entry.start, length: entry.size });
        } else if(entry.type === MPF_ENTRY_TAG.LargeThumbnailFHD){
            images.push({ source: 'mpf-fhd', role: 'thumbnail', offset: entry.start, length: entry.size });
        }
    }

    return images.sort((a, b) => a.length - b.length);
}

/**
 * ブラウザーが回転と反転を適用できるよう、必要な場合だけ表示用JPEGへOrientationを補う。
 *
 * @param {File} file - 選択したJPEG。
 * @param {Uint8Array} bytes - 選択したJPEGの読み取り済みデータ。
 * @param {ImageReference} image - 埋め込みJPEGの参照。
 * @param {import('./exif/inspector.js').ExifInspection[]} inspections - 元JPEGのExif解析結果。
 * @param {number|undefined} primaryOrientation - 元JPEGの主画像の向き。
 * @returns {Blob}
 */
export function createThumbnailPreview(file, bytes, image, inspections, primaryOrientation){
    const { offset, length } = image;
    const end = offset + length;

    const parent      = inspections.find(({ thumbnail }) => (thumbnail === image));
    const orientation = ((parent) ? readOrientation(parent.exif, IFD.THUMBNAIL) : undefined)
        ?? primaryOrientation
        ?? EXIF_ORIENTATION_TAG.NORMAL;

    if(orientation === EXIF_ORIENTATION_TAG.NORMAL){
        return file.slice(offset, end, 'image/jpeg');
    }

    const thumbnail = bytes.subarray(offset, end);
    const jpeg = parseJpeg(thumbnail);

    if(getOrientation(inspectExif(thumbnail, jpeg)) !== undefined){
        return file.slice(offset, end, 'image/jpeg');
    }

    const first  = jpeg.segments[1];
    const insert = offset + ((first?.kind === 'JFIF') ? first.end : 2);
    const big1   = (BIG_ENDIAN_BYTE_ORDER >> 8) & 0xff;
    const big2   = BIG_ENDIAN_BYTE_ORDER & 0xff;

    // JFIFが先頭にある場合はその位置を保ち、Exif APP1 を追加する。
    const exifApp1 = Uint8Array.of(
        0xff, 0xe1, 0x00, 0x22,                         // APP1、セグメント長
        0x45, 0x78, 0x69, 0x66, 0x00, 0x00,             // Exif識別子
        big1, big2, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // TIFFヘッダー (ビッグエンディアン)
        0x00, 0x01,                                     // IFD0のエントリー数
        0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, // Orientation、SHORT × 1
        0x00, orientation, 0x00, 0x00,
        0x00, 0x00, 0x00, 0x00                          // 次のIFDなし
    );

    return new Blob([
        file.slice(offset, insert),
        exifApp1,
        file.slice(insert, end)
    ], { type: 'image/jpeg' });
}
