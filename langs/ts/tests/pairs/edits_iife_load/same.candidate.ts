export const table: Record<string, number> = {};
(() => {
  for (const k of ['a', 'b']) table[k] = k.length as number;
})();
