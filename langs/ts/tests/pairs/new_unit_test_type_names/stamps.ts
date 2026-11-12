// (lane hs-builtin-class) counter-case: a constant of the same shape whose value reads a world global at load (the clock)
export const STAMPS = [Date.now()] satisfies ReadonlyArray<number>;

export function stampsWith(n: number): number[] {
	return [...STAMPS, n];
}
