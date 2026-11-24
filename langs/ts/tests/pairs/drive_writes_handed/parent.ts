// (m-hard-ask, design/drive-boundaries.md) a returned closure writes the record the unit was handed
export interface Stat { errs: number }
function bump(st: Stat): void { st.errs += 1; }
export function make(st: Stat): () => number {
  return () => {
    bump(st);
    return 1;
  };
}
