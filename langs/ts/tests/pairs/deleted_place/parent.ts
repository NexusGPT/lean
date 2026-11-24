export interface Handle { open: boolean }
export interface Stat { errs: number }
function release(h: Handle): void { h.open = false; }
function bump(st: Stat): void { st.errs += 1; }

export function cleanupRethrow(h: Handle, work: () => number): number {
  try {
    return work();
  } catch (e) {
    release(h);
    throw e;
  }
}

export function cleanupAdded(h: Handle, work: () => number): number {
  try {
    return work();
  } catch (e) {
    throw e;
  }
}

export function localHandle(work: () => number): number {
  const h: Handle = { open: true };
  try {
    return work();
  } catch (e) {
    release(h);
    throw e;
  }
}

export function deadCatch(a: number, b: number, st: Stat): number {
  try {
    return a + b;
  } catch (e) {
    bump(st);
    return -1;
  }
}
