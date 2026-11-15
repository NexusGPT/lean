import type { Unit } from './units';

/** A shape on the page. */
export interface Shape {
	w: number;
	h: number;
	/** The unit of `w` and `h`. */
	unit?: Unit;
}

export type Area = number;
