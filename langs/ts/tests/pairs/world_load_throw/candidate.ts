// (lane w9ep) a script whose top level ends the process once its functions are declared (a generator run outside its build)
export function scaled(n: number): number {
  return n * 3;
}

process.exit(1);
