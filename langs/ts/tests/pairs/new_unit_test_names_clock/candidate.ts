// (lane w9es) a unit whose reach names the clock's constructor as a value (`v instanceof Date`, no read of the clock): the
// static entry `names Date` refused every case before, though the test realm's own Date answers it and the clock is a stub
// the test sets when a case reads it (vi.useFakeTimers, setSystemTime)
function isDate(v: unknown): boolean {
  return v instanceof Date;
}

export function stamped(v: unknown): number {
  return isDate(v) ? 1 : 0;
}
