import { MP_ENTRY_BYTES, MP_INDEX_TAG } from './mpf-constants.js';
import {
    IFD_TYPE, IFD_ENTRY_BYTES, IFD_DIRECTORY_OVERHEAD, TIFF_HEADER_BYTES
} from './tiff-constants.js';
import { readTiffHeader } from './tiff-reader.js';

/**
 * MPF識別子の後に続くAPP2データから、MPインデックスIFDを読み取る。
 *
 * @param {Uint8Array} tiff
 * @return {
 *     {
 *         number, type, format,
 *         representative: boolean,
 *         dependentParent: boolean,
 *         dependentChild: boolean,
 *         size: number,
 *         dataOffset: number,
 *         dependencies: [number,number]
 *     }[]
 * }
 */
export function readMpf(tiff){
    const view   = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
    const header = readTiffHeader(view);

    if(!header){
        throw new Error('Invalid MPF TIFF header.');
    }

    const { little, firstIfd } = header;

    if(firstIfd < TIFF_HEADER_BYTES || firstIfd + IFD_DIRECTORY_OVERHEAD > tiff.length){
        throw new Error('MP Index IFD is outside APP2.');
    }

    const count  = view.getUint16(firstIfd, little);
    const ifdEnd = firstIfd + IFD_DIRECTORY_OVERHEAD + count * IFD_ENTRY_BYTES;

    if(ifdEnd > tiff.length){
        throw new Error('MP Index IFD is truncated.');
    }

    const tags = new Map();

    for(let index = 0; index < count; index++){
        const offset = index * IFD_ENTRY_BYTES + firstIfd + 2;
        const tag    = view.getUint16(offset, little);

        if(tag !== MP_INDEX_TAG.NumberOfImages && tag !== MP_INDEX_TAG.MPEntry){
            continue;
        }

        if(tags.has(tag)){
            throw new Error('Duplicate MP Index tag.');
        }

        tags.set(tag, {
            type: view.getUint16(offset + 2, little),
            count: view.getUint32(offset + 4, little),
            value: view.getUint32(offset + 8, little)
        });
    }

    const images  = tags.get(MP_INDEX_TAG.NumberOfImages);
    const entries = tags.get(MP_INDEX_TAG.MPEntry);

    if(images?.type !== IFD_TYPE.LONG || images.count !== 1 || images.value < 1){
        throw new Error('Invalid or missing MPF Number of Images.');
    }
    if(entries?.type !== IFD_TYPE.UNDEFINED || entries.count !== images.value * MP_ENTRY_BYTES){
        throw new Error('MP Entry byte count does not match Number of Images.');
    }

    const listStart = entries.value;
    const listEnd   = listStart + entries.count;

    if(
        listStart < TIFF_HEADER_BYTES
        || listEnd > tiff.length
        || (listStart < ifdEnd && listEnd > firstIfd)
    ){
        throw new Error('MP Entry list is outside APP2 data or overlaps the MP Index IFD.');
    }

    return Array.from({ length: images.value }, (_, index) => {
        const offset     = listStart + index * MP_ENTRY_BYTES;
        const attributes = view.getUint32(offset, little);

        return {
            number:          index + 1,
            type:            attributes & 0xffffff,
            format:          (attributes >>> 24) & 0b111,
            representative:  Boolean(attributes & 0x20000000),
            dependentParent: Boolean(attributes & 0x80000000),
            dependentChild:  Boolean(attributes & 0x40000000),
            size:            view.getUint32(offset + 4, little),
            dataOffset:      view.getUint32(offset + 8, little),
            dependencies:    [view.getUint16(offset + 12, little), view.getUint16(offset + 14, little)]
        };
    });
}
