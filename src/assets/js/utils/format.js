/**
 * 浮動小数点数の微小な演算誤差を許容して比較する。
 *
 * @param {number} a - 比較対象の数値。
 * @param {number} b - 比較対象の数値。
 * @param {number} factor - 許容誤差の倍率。
 * @returns {boolean}
 */
export function nearlyEqual(a, b, factor = 4){
    if(!Number.isFinite(a) || !Number.isFinite(b)){
        return false;
    }

    return (Math.abs(a - b) <= (Number.EPSILON * Math.max(Math.abs(a), Math.abs(b)) * factor));
}

/**
 * 数値をフォーマットする。
 *
 * @param {number} num
 * @param {string} locale
 * @param {number} digit
 * @return {string}
 */
export function numberFormat(num, locale = 'en-US', digit = 2){
    return num.toLocaleString(locale, {
        minimumFractionDigits: digit,
        maximumFractionDigits: digit
    });
}
