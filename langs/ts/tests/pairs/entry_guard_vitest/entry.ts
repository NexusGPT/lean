// A script run by Deno or Bun as the entry, its helpers imported by the tests.
export function padded(n: number, width: number): string {
  const s = String(Math.trunc(n));
  return s.length >= width ? s : '0'.repeat(width - s.length) + s;
}

function main(): void {
  for (const a of process.argv.slice(2)) console.log(padded(Number(a), 4));
}

if (import.meta.main) {
  main();
}
