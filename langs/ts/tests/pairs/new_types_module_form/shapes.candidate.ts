import type { Unit } from './units';

/** A shape on the page, local to this file. */
interface Shape {
	w: number;
	h: number;
	/** The unit of `w` and `h`. */
	unit?: Unit;
}

type Area = Shape['w'];
