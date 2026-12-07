import { MPF_IDENTIFIER_BYTES } from './constants.js';
import { JPEG_SOI_MARKER, JPEG_EOI_MARKER } from '../tiff/constants.js';
import { readMpf } from './reader.js';

/**
 * `start` と `end` はファイル先頭からのバイト位置。範囲は開始位置を含み、終了位置を含まない。
 * `issues` には宣言範囲や依存先の検査で検出した問題が入る。
 *
 * @typedef {import('./reader.js').MPEntry & {
 *     start: number,
 *     end: number,
 *     issues: string[]
 * }} InspectedMPEntry
 */

/**
 * MPインデックスを調査し、個々の画像をデコードすることなく、ファイル先頭を基準としたバイト範囲を確認する。
 *
 * @param {Uint8Array} bytes - ファイル全体のバイト列。
 * @param {import('../jpeg-parser.js').JpegInspection} jpeg - 同じファイルの先頭JPEGの解析結果。
 * @returns {{entries: InspectedMPEntry[], base: number, offset: number} | {error: string} | null}
 * MPFの解析結果。成功時の `base` はMPヘッダー先頭、`offset` はAPP2マーカー先頭のファイル内バイト位置。
 * MPFがなければ `null`、解析できなければ `error` を返す。
 */
export function inspectMpf(bytes, jpeg){
    const segments = jpeg.segments.filter(({ kind }) => (kind === 'MPF'));

    if(!segments.length){
        return null;
    }
    if(segments.length !== 1){
        return { error: 'Multiple MPF APP2 segments in the first JPEG.' };
    }

    const [segment] = segments;
    const base = segment.payload + MPF_IDENTIFIER_BYTES;

    try{
        const entries  = readMpf(bytes.subarray(base, segment.end));
        const firstEnd = jpeg.segments.find(({ marker }) => marker === (JPEG_EOI_MARKER & 0xff)).end;

        for(const entry of entries){
            // 最初の画像には特別なゼロオフセットが使用されており、
            // その他の画像のオフセットには MPエンディアン を基準としている。
            entry.start  = (entry.number === 1) ? 0 : base + entry.dataOffset;
            entry.end    = entry.start + entry.size;
            entry.issues = [];

            if(entry.number === 1 && (entry.dataOffset !== 0 || entry.end !== firstEnd)){
                entry.issues.push('First image offset or size disagrees with JPEG markers');
            }

            if(entry.number !== 1 && entry.start < firstEnd){
                entry.issues.push('Range starts inside the first JPEG');
            }

            // 範囲を確認してから、JPEGの場合のみ宣言範囲の両端がSOI/EOIかを確認する。
            if(entry.size < 4 || entry.end > bytes.length){
                entry.issues.push('Range is too short or outside the file');
            } else{
                const soi1 = JPEG_SOI_MARKER >> 8 & 0xff;
                const soi2 = JPEG_SOI_MARKER & 0xff;
                const eoi1 = JPEG_EOI_MARKER >> 8 & 0xff;
                const eoi2 = JPEG_EOI_MARKER & 0xff;

                if(
                    // JPEG
                    entry.format === 0
                    && (
                        // SOI (FF D8) 判定
                        bytes[entry.start] !== soi1 || bytes[entry.start + 1] !== soi2
                        // EOI (FF D9) 判定
                        || bytes[entry.end - 2] !== eoi1 || bytes[entry.end - 1] !== eoi2
                    )
                ){
                    entry.issues.push('Range has no JPEG SOI or EOI at its boundaries');
                }
            }

            if(entry.dependencies.some((number) => (number > entries.length || number === entry.number))){
                entry.issues.push('Invalid dependent image reference');
            }
        }

        const ranges = entries
            .filter(({ size, end }) => (size >= 4 && end <= bytes.length))
            .sort((a, b) => a.start - b.start);

        let previous = ranges[0];

        for(const entry of ranges.slice(1)){
            if(entry.start < previous.end){
                const issue = 'Range overlaps another MP Entry';

                if(!previous.issues.includes(issue)){
                    previous.issues.push(issue);
                }

                entry.issues.push(issue);
            }

            if(entry.end > previous.end){
                previous = entry;
            }
        }

        return {
            entries,
            base,
            offset: segment.offset
        };
    } catch(e){
        return { error: `MPF at JPEG byte ${segment.offset}: ${e.message}` };
    }
}
