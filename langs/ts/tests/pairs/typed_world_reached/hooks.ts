// (lane hs-typed-world) a project file the unit loads: its calls of the package are answered by the types the checker
// resolves at them (the overload the arguments pick, its generic instantiated; each box by its own setup)
import useThing from 'kit';
import { defineBox } from 'kit';

export const useCount = (): number | undefined => {
  const { data } = useThing('/count', (k: string) => k.length);
  return data;
};

export const useOpener = defineBox('opener', () => ({ open: (x: number) => x + 1 }));
export const useLimit = defineBox('limit', () => ({ limit: 3 }));
