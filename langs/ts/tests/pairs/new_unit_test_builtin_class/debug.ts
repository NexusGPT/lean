// (lane hs-builtin-class) counter-case: a member of node:util that reads the world (NODE_DEBUG) stays lean's handle
import { debuglog } from 'node:util';

const log = debuglog('lean');

export function traced(n: number): number {
	log('n=%d', n);
	return n + 1;
}
