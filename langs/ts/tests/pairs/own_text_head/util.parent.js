/**
 * @param {number} n
 * @returns {number}
 */
export function twice(n) {
	return n * 2;
}

/**
 * @param {Record<string, unknown>} obj
 * @param {string[]} keys
 * @returns {Record<string, unknown>}
 */
export function exclude(obj, keys) {
	/** @type {Record<string, unknown>} */
	var result = {};
	for (var key in obj) if (!keys.includes(key)) result[key] = obj[key];
	return result;
}
