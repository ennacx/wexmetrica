import { MPF_IDENTIFIER_BYTES } from './mpf-constants.js';
import { readMpf } from './mpf-reader.js';

/**
 * MPインデックスを調査し、個々の画像をデコードすることなくファイル内の相対範囲を確認する。
 *
 * @param bytes
 * @param jpeg
 * @return {
 *     {
 *         entries: {
 *             number, type, format,
 *             representative: boolean,
 *             dependentParent: boolean,
 *             dependentChild: boolean,
 *             size: number,
 *             dataOffset: number,
 *             dependencies: [number, number]
 *         }[],
 *         base: *,
 *         offset: *
 *     }
 *     |{error: string}
 *     |null
 * }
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
        const firstEnd = jpeg.segments.find(({ marker }) => marker === 0xd9).end;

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

            if(entry.size < 4 || entry.end > bytes.length){
                entry.issues.push('Range is too short or outside the file');
            } else if(
                entry.format === 0
                && (
                    bytes[entry.start] !== 0xff
                    || bytes[entry.start + 1] !== 0xd8
                    || bytes[entry.end - 2] !== 0xff
                    || bytes[entry.end - 1] !== 0xd9
                )
            ){
                entry.issues.push('Range has no JPEG SOI or EOI at its boundaries');
            }

            if(entry.dependencies.some(number => number > entries.length || number === entry.number)){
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

        return { entries, base, offset: segment.offset };
    } catch(e){
        return { error: `MPF at JPEG byte ${segment.offset}: ${e.message}` };
    }
}
