import { MPF_ENTRY_TAG } from './mpf/constants.js';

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
