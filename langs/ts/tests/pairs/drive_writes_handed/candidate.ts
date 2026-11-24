// (m-hard-ask, design/drive-boundaries.md) the candidate deletes the closure's write
export interface Stat { errs: number }
function bump(st: Stat): void { st.errs += 1; }
export function make(st: Stat): () => number {
  return () => {
    return 1;
  };
}
