// (lane hs-builtin-class) module constants whose initialisers name types: erased by the compiler, no value read at load
interface Row {
	id: string;
	name: string;
	cost: number;
}

export const COLUMNS = ['id', 'name'] as const satisfies ReadonlyArray<keyof Row>;
export const LIMITS = { cost: 10 } as Readonly<Partial<Record<keyof Row, number>>>;
