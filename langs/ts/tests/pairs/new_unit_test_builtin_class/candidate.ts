// (lane hs-builtin-class) the units of the builtin-class pair: each reaches a builtin of Node read at load
import { TickBus } from './emitter';
import { Lines, sameAs } from './lines';

// shape 1: a subclass of EventEmitter (node:events, extended at load) made and driven by the unit
export function relay(n: number): number {
	const bus = new TickBus();
	let got = -1;
	bus.on('tick', (x: number) => {
		got = x * 2;
	});
	bus.publish('tick', n);
	return got;
}

// shape 2: a node:string_decoder class constructed in a field, a node:util function held as a value
export function decodeBoth(a: number[], b: number[]): string {
	const lines = new Lines();
	const text = lines.feed(a) + lines.feed(b);
	return sameAs(a, b) ? `same:${text}` : text;
}
