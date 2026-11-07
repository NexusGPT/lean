// a result a timer's callback writes, returned through a promise; a timer cleared on a flag before it fires
export function settleAfter(value: number, ms: number): Promise<number> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(value * 2);
    }, ms);
  });
}

export function schedule(log: string[], cancel: boolean): string[] {
  const t = setTimeout(() => {
    log.push('fired');
  }, 50);
  if (cancel) {
    clearTimeout(t);
    log.push('cleared');
  }
  return log;
}
