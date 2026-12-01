import {
    BIG_ENDIAN_BYTE_ORDER, LITTLE_ENDIAN_BYTE_ORDER,
    TIFF_HEADER_BYTES, TIFF_MAGIC
} from './tiff-constants.js';

/**
 * ExifとMPFで共有されるバイトオーダー、および最初のIFDオフセットを読み取る。
 *
 * @param {DataView} view
 * @return {{little: boolean, firstIfd: number}|null}
 */
export function readTiffHeader(view){
    if(view.byteLength < TIFF_HEADER_BYTES){
        return null;
    }

    const order  = view.getUint16(0);
    const little = (order === LITTLE_ENDIAN_BYTE_ORDER);

    if((!little && order !== BIG_ENDIAN_BYTE_ORDER) || view.getUint16(2, little) !== TIFF_MAGIC){
        return null;
    }

    return {
        little,
        firstIfd: view.getUint32(4, little)
    };
}
