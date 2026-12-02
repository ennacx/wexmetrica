import { MP_ENTRY_BYTES, MP_INDEX_TAG } from './constants.js';
import {
    IFD_TYPE, IFD_ENTRY_BYTES, IFD_DIRECTORY_OVERHEAD, TIFF_HEADER_BYTES
} from '../tiff/constants.js';
import { readTiffHeader } from '../tiff/reader.js';

/**
 * MP Indexから読み取った1画像分の情報。ファイル上のMP Entryレコードは16バイト。
 * - Individual Image Attribute (4 byte)
 * - Individual Image Size (4 byte)
 * - Individual Image Data Offset (4 byte)
 * - Dependent image 1 Entry Number (2 byte)
 * - Dependent image 2 Entry Number (2 byte)
 *
 * @typedef {object} MPEntry
 * @property {number} number - MP Index内のエントリ番号。格納順に1から数える。
 * @property {number} type - 属性フィールドの下位24ビットに格納された "MP Type Code"。
 * @property {number} format - 属性フィールドのビット26〜24に格納された画像データ形式。0はJPEG。
 * @property {boolean} representative - 代表画像フラグが立っていれば `true`。
 * @property {boolean} dependentParent - 他の画像がこの画像に依存することを示す親画像フラグ。
 * @property {boolean} dependentChild - この画像が他の画像に依存することを示す子画像フラグ。
 * @property {number} size - 個別画像の宣言サイズ (byte)。JPEGではSOIとEOIの両方を含む。
 * @property {number} dataOffset - 格納された画像開始オフセット (byte)。先頭画像は規定値0、後続画像はMPヘッダーの MP Endian フィールドの先頭基準。
 * @property {number[]} dependencies - 依存する画像を示す2つのエントリ番号。MP Index 内で1始まり、0は参照なし。
 *
 * @see MP Entry Internal Fields - https://www.cipa.jp/std/documents/e/DC-X007_E.pdf
 */

/**
 * MPF識別子の後に続くAPP2データから、MPインデックスIFDを読み取る。
 *
 * @param {Uint8Array} tiff - MP EndianフィールドからAPP2ペイロード末尾までのバイト列。
 * @returns {MPEntry[]} MP Indexに格納された順序の画像エントリ。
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
    const ifdEnd = count * IFD_ENTRY_BYTES + firstIfd + IFD_DIRECTORY_OVERHEAD;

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
            type:  view.getUint16(offset + 2, little),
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

    // MP Index IFD の MPEntry タグは、画像ごとに16バイトのレコードが連続する値領域を指す。
    // UNDEFINED 型なので count は総バイト数で NumberOfImages × 16 と一致する。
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
        const offset       = index * MP_ENTRY_BYTES + listStart;
        const attributes   = view.getUint32(offset, little);
        const size         = view.getUint32(offset + 4, little);
        const dataOffset   = view.getUint32(offset + 8, little);
        const dependencies = [view.getUint16(offset + 12, little), view.getUint16(offset + 14, little)];
        const type         = attributes & 0xffffff;

        /**
         * 属性フィールドは bit 31が親、30が子、29が代表画像、28–27が予約、26–24が画像形式、23–0がMP Type Code。
         *
         * @see 5.2.3.3.1 Individual Image Attribute - https://www.cipa.jp/std/documents/e/DC-X007_E.pdf
         */
        return {
            number:          index + 1,
            type,
            format:          (attributes >>> 24) & 0b111,
            representative:  Boolean(attributes & 0x20000000),
            dependentParent: Boolean(attributes & 0x80000000),
            dependentChild:  Boolean(attributes & 0x40000000),
            size,
            dataOffset,
            dependencies,
        };
    });
}
