// (lane m-hard-ask, design/style-child.md, the lead's ruling of 22 Nov) THE STYLESHEET CHILD: the one process lean starts
// WITHOUT --disallow-code-generation-from-strings, because the stylesheet compiler (sass, a compiled Dart runtime) makes its
// exception class from a string while it loads. It runs no code under check, ever:
// - components.mjs styleChild starts it under Node's permission mode: read access to lean's own tree and the compiler's
//   folders only (no file of the repository at all), no write, no child process, no worker; the network denied as
//   LEAN_NET says;
// - it loads only the compiler, from the folder it is handed (LEAN_COMPONENT_MODULES), and no file of the repository as code;
// - its input is DATA on its standard input: { compiler, syntax, filename, data, files: { <absolute path>: text },
//   resolved: { <key>: <absolute path> | null } }: the stylesheets a compile may load are TEXT the parent
//   read from the side's own tree, and every load is the parent's answer; a load the parent has not answered ends the
//   compile with { ok: false, need: { from, url } }, and the parent answers it (or refuses it: an import that leaves the
//   side's tree is not followed) and starts the child again;
// - its output is DATA on its standard output: { ok: true, css, loaded } or { ok: false, error } or { ok: false, need }.
// The compiler is handed no function but this file's importer over `resolved` and `files`: no custom function, no logger
// of the repository, no source map. LEAN_STYLE_TEST_FAULT=spin (a test's injection): the child spins, for the processor bound.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { netMode, denyNetwork } from './net-deny.mjs';

if (netMode() === 'deny') denyNetwork({ side: () => 'stylesheet' });
const write = (x) => { process.stdout.write(JSON.stringify(x)); };
let input;
try { input = JSON.parse(fs.readFileSync(0, 'utf8')); } catch (e) { write({ ok: false, error: `the stylesheet child read no input: ${String(e.message).slice(0, 200)}` }); process.exit(0); }
if (process.env.LEAN_STYLE_TEST_FAULT === 'spin') for (;;) { /* the processor bound's test: no output, ever */ }
const files = input.files && typeof input.files === 'object' ? input.files : {}, resolved = input.resolved && typeof input.resolved === 'object' ? input.resolved : {};
const entry = path.resolve(String(input.filename));
// every stylesheet is named by a URL of lean's own scheme, never a file: URL, so the compiler resolves no load against the
// disk (a file: entry URL would make it read the side's files from the disk itself): each load comes to this importer
const SCHEME = 'lean-side:';
const toSide = (abs) => new URL(pathToFileURL(abs).href.replace(/^file:/, SCHEME));
const fromSide = (u) => fileURLToPath(String(u).replace(/^lean-side:/, 'file:'));
let need = null;
const importer = {
  canonicalize(url, context) {
    let from = context?.containingUrl?.protocol === SCHEME ? fromSide(context.containingUrl) : entry, rel = url;
    if (url.startsWith(SCHEME)) { // a load the compiler resolved against its loading file: asked as the relative load it was
      if (Object.hasOwn(resolved, url)) return resolved[url] === null ? null : toSide(resolved[url]);
      const abs = fromSide(url); rel = path.relative(path.dirname(from), abs).split(path.sep).join('/'); if (!rel.startsWith('.')) rel = './' + rel;
    } else if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return null; // a scheme the compiler owns (sass:) or a file: URL: not followed here
    const key = url.startsWith(SCHEME) ? url : `${from}\0${url}`;
    if (!Object.hasOwn(resolved, key)) { need = { from, url: rel, key }; throw new Error(`lean: load not answered yet: ${rel}`); }
    return resolved[key] === null ? null : toSide(resolved[key]);
  },
  load(canonical) {
    const abs = fromSide(canonical);
    if (!Object.hasOwn(files, abs)) return null;
    return { contents: String(files[abs]), syntax: abs.endsWith('.sass') ? 'indented' : abs.endsWith('.css') ? 'css' : 'scss' };
  },
};
try {
  const sass = createRequire(path.join(path.resolve(String(input.compiler)), '__lean_style__.js'))('sass');
  const r = sass.compileString(String(input.data), { syntax: input.syntax === 'indented' ? 'indented' : 'scss', url: toSide(entry), importer, importers: [importer], sourceMap: false, ...(sass.Logger?.silent ? { logger: sass.Logger.silent } : {}) });
  write({ ok: true, css: r.css, loaded: (r.loadedUrls ?? []).filter((u) => u.protocol === SCHEME).map((u) => fromSide(u)) });
} catch (e) {
  write(need ? { ok: false, need } : { ok: false, error: String(e?.message ?? e).split('\n')[0].slice(0, 300) });
}
