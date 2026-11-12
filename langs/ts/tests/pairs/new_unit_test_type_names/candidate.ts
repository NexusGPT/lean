// (lane hs-builtin-class) the units of the type-names pair: each holds a module constant without a trap
import { COLUMNS, LIMITS } from './columns';

export function selectOf(extra: string): string[] {
	return [...COLUMNS, extra];
}

export function limitOf(fallback: number): number {
	const all = Object.values(LIMITS);
	return all.length ? all[0] ?? fallback : fallback;
}
