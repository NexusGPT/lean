// the repository's declaration of its bootstrap global: the host sets `kernel` before any module of the project loads
declare namespace kernel {
  function clampLevel(n: number): number;
  const Symbol: SymbolConstructor;
}
