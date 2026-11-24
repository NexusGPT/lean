export interface Handle { open: boolean }
function release(h: Handle): void { h.open = false; }

export function fewInputs(work: () => number): number {
  const h: Handle = { open: true };
  try {
    return work();
  } catch (e) {
    release(h);
    throw e;
  }
}

export function manyInputs(s: string): number {
  return Number("1") + Number(s.length);
}
