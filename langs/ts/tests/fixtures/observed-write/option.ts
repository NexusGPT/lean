const entries = new Map<string, string>();
export function seed(key: string, value: string): void { entries.set(key, value); }
export function unset(key: string): void { entries.delete(key); }
export function view(key: string, opts: { enabled: boolean; accepts: (key: string) => boolean }) {
  if (entries.has(key)) return { saved: true };
  return { saved: opts.enabled && opts.accepts(key) };
}
