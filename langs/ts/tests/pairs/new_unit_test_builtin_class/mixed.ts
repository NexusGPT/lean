// (lane hs-builtin-class) a module of node:util both pure (isDeepStrictEqual, Node's own) and world (styleText reads the
// stream's TTY and NO_COLOR: lean's handle, which the test stubs): the stub keeps the pure member Node's own
import { isDeepStrictEqual, styleText } from 'node:util';

export function compareRows(a: number[], b: number[]): string {
	const mark = styleText('red', 'x');
	return isDeepStrictEqual(a, b) ? `same:${a.length}` : `diff:${typeof mark}`;
}
