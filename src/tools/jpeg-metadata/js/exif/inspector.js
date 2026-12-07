/**
 * JPEGのExif APP1を読み取り、Inspectの表示モデルを組み立てる。
 */

import { IFD_TYPE } from '../tiff/constants.js';
import { decode as tiffDecode } from '../tiff/decoder.js';
import { IFD, EXIF_IMAGE_TAG, ORIENTATION_TAG } from './constants.js';
import { EXIF_DEFINITIONS } from './definitions.js';
import { readExif } from './reader.js';
import { formatExifEntry } from './formatter.js';

/**
 * @typedef {object} ExifDisplayModel
 * @property {{source: string, tag: number, label: string, value: string}[]} fields - 主要項目に表示する値。
 * @property {{source: string, tag: number, label: string, value: string}[]} gpsFields - GPS欄に表示する値。
 * @property {{source: string, tag: number}[]} otherTags - 詳細一覧に表示するタグのIFD名とID。
 */

/**
 * 指定IFDの有効なOrientation（SHORT型・1要素・1〜8）を取得する。
 *
 * @param {import('./exif-reader.js').ExifData} exif - 解析済みExif。
 * @param {string} [directory=IFD.PRIMARY] - 対象のIFD名。
 * @returns {number|undefined} 有効値。欠落・不正ならundefined。
 */
export function readOrientation(exif, directory = IFD.PRIMARY){
    const entry = exif.directories.get(directory)?.get(EXIF_IMAGE_TAG.Orientation);

    if(!entry || entry.type !== IFD_TYPE.SHORT || entry.count !== 1){
        return undefined;
    }

    const decoded = tiffDecode(entry, exif.little);
    const value = (decoded.kind === 'numeric') ? decoded.values[0] : undefined;

    return (
        Number.isInteger(value)
        && value >= ORIENTATION_TAG.NORMAL
        && value <= ORIENTATION_TAG.ROTATE_270_CW
    )
        ? value
        : undefined;
}

/**
 * ファイル順で最初の有効な主画像Orientationを取得する。
 *
 * @param {ExifInspection[]} inspections - Exif APP1ごとの解析結果。
 * @returns {number|undefined} 有効値。取得できなければundefined。
 */
export function getOrientation(inspections){
    for(const { exif } of inspections){
        const value = exif && readOrientation(exif);

        if(value !== undefined){
            return value;
        }
    }

    return undefined;
}

/**
 * 読み取り済みのIFDを、表示名のある項目と詳細一覧に振り分ける。
 *
 * @param {import('./exif-reader.js').ExifData} exif - Exif APP1の解析結果。
 * @returns {ExifDisplayModel} 書き換えや削除とは独立した表示用データ。
 */
export function createExifDisplayModel(exif){
    const fields    = [];
    const gpsFields = [];
    const otherTags = [];

    for(const [source, entries] of exif.directories){
        for(const entry of entries.values()){
            const label = EXIF_DEFINITIONS[source]?.[entry.tag]?.label;

            if(label){
                const pushData = {
                    source,
                    tag: entry.tag,
                    label,
                    value: formatExifEntry(source, entry, exif.little),
                };

                if(source !== IFD.GPS){
                    fields.push(pushData);
                } else{
                    gpsFields.push(pushData);
                }
            } else{
                otherTags.push({
                    source,
                    tag: entry.tag,
                });
            }
        }
    }

    return { fields, gpsFields, otherTags };
}

/**
 * Exif APP1ごとの読み取り結果。失敗時は元のセグメントとエラー文を保持する。
 *
 * @typedef {(
 *   {segment: import('../jpeg-parser.js').JpegSegment, exif: import('./reader.js').ExifData, thumbnail: import('../images.js').ImageReference | null, error?: undefined}
 *   | {segment: import('../jpeg-parser.js').JpegSegment, exif?: undefined, thumbnail?: undefined, error: string}
 *   )} ExifInspection
 */

/**
 * JPEG内のExif APP1をファイル順に同期解析し、個別の失敗を結果に記録する。
 *
 * @param {Uint8Array} bytes - JPEGの元バイト列。
 * @param {import('../jpeg-parser.js').JpegInspection} jpeg - 同じバイト列を解析した結果。
 * @returns {ExifInspection[]} Exif APP1 ごとの結果。Exifセグメントがなければ空配列。
 */
export function inspectExif(bytes, jpeg){
    return jpeg.segments.filter(({ kind }) => kind === 'Exif').map((segment) => {
        try{
            const tiffStart = segment.payload + 6;
            const tiffEnd   = segment.end;
            const exif      = readExif(bytes.subarray(tiffStart, tiffEnd));

            const { thumbnail } = exif;

            return {
                segment,
                exif,
                thumbnail: (thumbnail)
                    ? {
                        source: 'exif',
                        role: 'thumbnail',
                        offset: tiffStart + thumbnail.offset,
                        length: thumbnail.length
                    }
                    : null,
            };
        } catch(error){
            return {
                segment,
                error: error.message,
            };
        }
    });
}
