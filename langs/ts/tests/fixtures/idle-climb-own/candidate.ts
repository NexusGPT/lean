// an input of no declared kind, narrowed by a class test; the version pair differs in a numeric test of what a
// method of the instance answers (an own member of the instance may answer any value)
const MARKERS = new Set(['__isDate', '__isMap']);

function encodeValue(value: unknown): unknown {
	if (value === null || value === undefined) return value;
	if (value instanceof Date) {
		return { __isDate: true, __isoString: Number.isNaN(value.getTime()) ? '' : value.toISOString() };
	}
	if (typeof value === 'number' && Number.isNaN(value)) return { __isNaN: true };
	if (typeof value !== 'object') return value;
	if (value instanceof Map) {
		return { __isMap: true, __entries: [...value.entries()].map(([k, v]) => [encodeValue(k), encodeValue(v)]) };
	}
	if (Array.isArray(value)) return value.map(encodeValue);
	const record = value as Record<string, unknown>;
	const result: Record<string, unknown> = {};
	let collides = false;
	for (const key of Object.keys(record)) {
		if (MARKERS.has(key)) collides = true;
		result[key] = encodeValue(record[key]);
	}
	return collides ? { __isEscaped: true, __value: result } : result;
}

export function hostCall(fn: () => unknown): string {
	return JSON.stringify(encodeValue(fn()));
}
