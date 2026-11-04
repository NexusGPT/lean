// the runtime's own bootstrap global, set by its host before any library module loads
declare namespace primordials {
  function MathMin(...values: number[]): number;
  function MathMax(...values: number[]): number;
  const SymbolFor: (key: string) => symbol;
}
