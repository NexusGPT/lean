// a unit of a package whose vitest setup (test/setup.ts) calls a package and registers a hook when the runner loads it:
// the setup's requests are the runner's, so the module binding this unit reads was set at load with nothing asked
let width = 8;

export function pad(s: string): string {
  const text = s.trim();
  return text.length >= width ? text : text + ' '.repeat(width - text.length);
}
