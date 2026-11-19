// (lane m-world-restate, design/file-url.md) a file's URL from its path and a path from a file URL, as Node makes and reads
// them: pathToFileURL percent-encodes what the URL parser would read as syntax (`#` a fragment, `?` a query, `%` an
// escape) and the parser encodes a space and a non-ASCII letter; fileURLToPath decodes. A URL made as text
// ('file://' + path) is cut at a `#` and keeps a space raw, and a path read back by slicing or by `.pathname` keeps `%23`
// and `%20`: under a folder whose name holds such a character (a checkout named `<owner>__<repo>#<pr>`, a user's
// `My Projects`) the program under check read another place than Node gives it, and lean's own files were not found.
// Every site of lean's that makes or reads a file URL goes through these two; each site keeps its own switch (its
// former text) at the site.
import { fileURLToPath, pathToFileURL } from 'node:url';
import { realpathSync } from 'node:fs';
import path from 'node:path';
import { broken } from '../break.mjs';

export const urlOfPath = (abs) => pathToFileURL(abs).href;
// a URL (a string or a URL object) to its path; a text that is no file URL is returned as it is
export const pathOfUrl = (u) => {
  const s = typeof u === 'string' ? u : String(u?.href ?? u);
  if (!s.startsWith('file:')) return s;
  try { return fileURLToPath(s); } catch { return s.replace(/^file:\/\//, ''); }
};
// a stack frame's file: V8 prints a module's URL (encoded), a script's path (raw)
export const pathOfFrame = (f) => (typeof f === 'string' && f.startsWith('file://') ? pathOfUrl(f) : f);
// lean's own module's place (`import.meta.url` of a file of lean's), as a path. LEAN_BREAK=file-url-self: the URL's raw
// pathname, as before (under such a folder lean did not find its own tables: ENOENT on translate/library.json)
export const selfPath = (metaUrl) => (broken('file-url-self') ? new URL(String(metaUrl?.href ?? metaUrl)).pathname : pathOfUrl(metaUrl));
// (lane m-world-restate, design/file-url.md) is this module the process's entry (`node <file>`)? Node gives a module its
// real path (`import.meta.url`, symbolic links resolved) and the entry as typed (`process.argv[1]`): a lean reached through a
// linked folder compared the two as text, found them different, ran no main and exited 0 with no rows. Both sides are now
// real paths. LEAN_BREAK=entry-realpath: the two compared as text, as before
const realOr = (p) => { try { return realpathSync(p); } catch { return p; } };
export const isEntry = (metaUrl) => {
  const argv = process.argv[1]; if (!argv) return false;
  const self = fileURLToPath(String(metaUrl?.href ?? metaUrl));
  if (broken('entry-realpath')) return path.resolve(argv) === self;
  return realOr(path.resolve(argv)) === realOr(self);
};
