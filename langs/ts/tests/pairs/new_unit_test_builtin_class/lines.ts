// (lane hs-builtin-class) a class of node:string_decoder constructed in a class field, and a pure member of node:util
// held as a value (no call at the read)
import { StringDecoder } from 'node:string_decoder';
import { isDeepStrictEqual } from 'node:util';

export class Lines {
	private readonly decoder = new StringDecoder('utf8');
	feed(bytes: number[]): string {
		return this.decoder.write(new Uint8Array(bytes));
	}
}

export const sameAs: (a: unknown, b: unknown) => boolean = isDeepStrictEqual;
