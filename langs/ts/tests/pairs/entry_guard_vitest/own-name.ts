// The entry compared with the file's own name, and with its own path.
export function slug(text: string): string {
  return String(text).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

if (process.argv[1].endsWith('own-name.ts')) {
  for (const a of process.argv.slice(2)) console.log(slug(a));
}
if (import.meta.filename === process.argv[1]) {
  process.exitCode = 0;
}
