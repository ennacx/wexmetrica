/** SOI と EOI のタグID */
export const JPEG_SOI_MARKER = 0xffd8;
export const JPEG_EOI_MARKER = 0xffd9;

/** TIFFのIFDエントリで使う型名と型番号の対応。 */
export const IFD_TYPE = Object.freeze({
    BYTE:       1,
    ASCII:      2,
    SHORT:      3,
    LONG:       4,
    RATIONAL:   5, // 最初のlongが分子、次のlongが分母。
    SBYTE:      6, // Signed byte
    UNDEFINED:  7, // 8bit byte
    SSHORT:     8, // Signed short
    SLONG:      9, // Signed long
    SRATIONAL: 10, // Signed rational
    FLOAT:     11,
    DOUBLE:    12,
    IFD:       13, // TIFF Technical Note 1
});

/** リトルエンディアンのバイトオーダー */
export const LITTLE_ENDIAN_BYTE_ORDER = 0x4949;
/** ビッグエンディアンのバイトオーダー */
export const BIG_ENDIAN_BYTE_ORDER    = 0x4d4d;

/**
 * TYPE_BYTES のインデックスはTIFF型番号、値はその型に当てはまるバイト数
 * インデックス0の値は、不正な型番号を弾くための番兵値。
 *
 * ex. Idx.2 = ASCII(1 byte)、Idx.3 = SHORT(2 bytes)、Idx.4 = LONG(4 bytes)、Idx.5 = RATIONAL(8 bytes)
 *
 * @type {number[]}
 */
export const TYPE_BYTES = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4];
export const TYPE_NAMES = new Map(Object.entries(IFD_TYPE).map(([name, type]) => [type, name]));
export const TIFF_MAGIC = 42;
export const TIFF_HEADER_BYTES = 8;
export const IFD_ENTRY_BYTES = 12;
/** IFDのタグ件数（2バイト）と次のIFDへのポインター（4バイト）。 */
export const IFD_DIRECTORY_OVERHEAD = 6;
export const IFD_INLINE_VALUE_BYTES = 4;
