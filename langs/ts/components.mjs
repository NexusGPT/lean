// A file some compiler the repository installs turns into a JavaScript module (lane hs-components,
// design/components.md). A single-file component (`.vue`, `.svelte`) holds a script (TypeScript or JavaScript), a
// template and styles; the repository's own compiler, the version its install holds, emits one module with a source
// map. lean reads that module as the file's unit source: its functions are units as in any module (the component's
// instance function holds the script's top level and the template's render), and every line lean names in it is
// mapped back through the source map to the line of the component the author wrote. A style block emits no
// JavaScript: its edits keep a reason of their own (the page's look; no instrument reads it), never "the same".
//
// One entry per compiler, never per repository: its file extension, the module names the compiler is found by
// (resolved as Node resolves them from the component's own folder, so the install the repository declares and links
// is the one read), and how it compiles one text. A compiler that resolves outside every node_modules folder is the
// repository's own source (the repository builds that compiler): its components are its tests' input, test data.
// A component whose compiler is not installed, or that its compiler rejects, is a named reason (`reason`), never a
// silent skip. LEAN_BREAK=hs-components (tests/break.mjs): no component is compiled (every edit `artifact:non-source`).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { broken } from './break.mjs';

const require = createRequire(import.meta.url);
const hash = (v) => createHash('sha256').update(v).digest('hex');

export const COMPILERS = [
  { ext: '.vue', name: 'vue', modules: ['vue/compiler-sfc', '@vue/compiler-sfc'], packageNames: ['vue', '@vue/compiler-sfc'], compile: compileVue },
  { ext: '.svelte', name: 'svelte', modules: ['svelte/compiler'], packageNames: ['svelte'], compile: compileSvelte },
];
export const COMPONENT_FILE = new RegExp(`(?:${COMPILERS.map((c) => c.ext.replace('.', '\\.')).join('|')})$`, 'i');
export const isComponent = (file) => !broken('hs-components') && COMPONENT_FILE.test(String(file ?? ''));
const entryOf = (file) => COMPILERS.find((c) => String(file).toLowerCase().endsWith(c.ext));

// the compiler a component at `rel` reads, resolved from the component's folder under `root`: { entry, file, version,
// own, module } or { reason }
const compilers = new Map();
// (the lead, design/hs-side-read.md) A side's own files are read as the side holds them: `read(path)` gives the text of
// a repository-relative path on that side, or null. The side is a commit (ci/ledger.mjs reads it from git; the folder at
// --repo need hold no file of it, and the bench's holds none) or the worktree. Unset: the files under `root`.
// LEAN_BREAK=hs-side-read: every side read from the folder.
export const diskRead = (root) => Object.assign((rel) => { try { return fs.readFileSync(path.join(path.resolve(root), rel), 'utf8'); } catch { return null; } }, { side: 'WORKTREE' });
const readOf = (root, read) => (read && !broken('hs-side-read') ? read : diskRead(root));
export function compilerFor(root, rel, read) {
  const entry = entryOf(rel);
  if (!entry) return { reason: 'no compiler entry' };
  read = readOf(root, read);
  // a component inside the compiler's own package (its nearest package.json names the compiler's package) is that
  // compiler's test input, whether or not a built compiler is there to resolve
  for (let dir = path.posix.dirname(String(rel).split(path.sep).join('/')); ; dir = path.posix.dirname(dir)) {
    let pkg = null; try { pkg = JSON.parse(read(dir === '.' ? 'package.json' : `${dir}/package.json`)); } catch { /* up */ }
    if (pkg) { if (entry.packageNames.includes(pkg.name)) return { own: true, entry, version: pkg.version ?? null }; break; }
    if (dir === '.' || dir === '/') break;
  }
  const from = path.join(path.resolve(root), path.dirname(rel), '__lean_component__.js');
  let file = null;
  for (const m of entry.modules) { try { file = createRequire(from).resolve(m); break; } catch { /* the next name */ } }
  if (!file) return { reason: `component compiler not installed: ${entry.modules.join(' or ')} does not resolve from ${path.dirname(rel) || '.'}` };
  if (compilers.has(file)) return compilers.get(file);
  let version = null;
  for (let dir = path.dirname(file); dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const p = path.join(dir, 'package.json');
    try { const pkg = JSON.parse(fs.readFileSync(p, 'utf8')); if (entry.packageNames.includes(pkg.name)) { version = pkg.version ?? null; break; } } catch { /* up */ }
  }
  let out;
  try { out = { entry, file, version, own: !file.split(path.sep).includes('node_modules'), module: createRequire(from)(file) }; }
  catch (e) { out = { reason: `component compiler did not load: ${entry.modules[0]}: ${String(e.message).split('\n')[0].slice(0, 160)}` }; }
  compilers.set(file, out);
  return out;
}

// One side of a component compiled: { code, ext, segments, parts, browserRanges?, otherForm?, compiler } or { reason }. `segments[i]`
// lists the emitted line i+1's mapped columns as [column, component line, component column]; `parts` the component's blocks
// [{ kind: 'script'|'template'|'style'|'custom', start, end }] (lines); when the unit source is not the module the browser
// runs (svelte's server form), `browserRanges`: the [start, end) offsets of the component's code only the browser runs, and `otherForm` the browser form's hash.
const compiled = new Map();
export function compileComponent(root, rel, text, read) {
  read = readOf(root, read);
  const c = compilerFor(root, rel, read);
  if (c.reason) return { reason: c.reason };
  if (c.own && !c.module) return { own: true, compiler: { name: c.entry.name, version: c.version, own: true } }; // test data: nothing to compile
  const key = hash(JSON.stringify([c.file, rel, text, read.side ?? null])); // a component may read other files of its side (a Vue script's imported types)
  if (compiled.has(key)) return compiled.get(key);
  let out;
  try { out = { ...c.entry.compile(c, root, rel, text, read), compiler: { name: c.entry.name, version: c.version, own: c.own } }; }
  catch (e) { out = { reason: `component compile failed (${c.entry.name}${c.version ? ' ' + c.version : ''}): ${String(e.message).split('\n')[0].slice(0, 200)}` }; }
  compiled.set(key, out);
  return out;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
// a source map's `mappings` (v3) as, per emitted line, [column, source line (1-based)] in column order
export function decodeMappings(mappings) {
  const out = [];
  let sourceLine = 0, sourceCol = 0, src = 0, nameIdx = 0;
  for (const line of String(mappings ?? '').split(';')) {
    const segs = [];
    let col = 0;
    if (line) for (const s of line.split(',')) {
      const v = []; let shift = 0, val = 0;
      for (const ch of s) { const d = B64.indexOf(ch); val += (d & 31) << shift; if (d & 32) shift += 5; else { v.push(val & 1 ? -(val >>> 1) : val >>> 1); val = 0; shift = 0; } }
      if (!v.length) continue;
      col += v[0];
      if (v.length >= 4) { src += v[1]; sourceLine += v[2]; sourceCol += v[3]; if (v.length >= 5) nameIdx += v[4]; segs.push([col, sourceLine + 1, sourceCol]); }
      else segs.push([col, 0]); // a segment that maps to no source ends the previous one
    }
    out.push(segs.sort((a, b) => a[0] - b[0]));
  }
  return out;
}
const lineOf = (text, offset) => { let n = 1; for (let i = 0; i < offset && i < text.length; i++) if (text.charCodeAt(i) === 10) n++; return n; };

function compileVue(c, root, rel, text, read) {
  const sfc = c.module;
  // the files the compiler reads beside the component (a type imported from another file of the repository): the side's
  // own (`read`); a path outside the repository or under an install (node_modules) is the install's, on the disk
  const base = path.resolve(root);
  const own = (f) => { const r = path.relative(base, path.resolve(String(f))); return !r || r.startsWith('..') || path.isAbsolute(r) || r.split(path.sep).includes('node_modules') ? null : r.split(path.sep).join('/'); };
  const sideFs = {
    fileExists: (f) => { const r = own(f); return r === null ? fs.existsSync(f) : read(r) !== null; },
    readFile: (f) => { const r = own(f); if (r !== null) return read(r) ?? undefined; try { return fs.readFileSync(f, 'utf8'); } catch { return undefined; } },
    realpath: (f) => { if (own(f) !== null) return f; try { return fs.realpathSync(f); } catch { return f; } },
  };
  if (typeof sfc.registerTS === 'function') sfc.registerTS(() => require('./vendor/typescript/lib/typescript.js')); // type-only props imported from another file
  const filename = path.join(root, rel);
  const { descriptor, errors } = sfc.parse(text, { filename, sourceMap: true });
  if (errors?.length) throw new Error(String(errors[0].message ?? errors[0]));
  const id = hash(rel).slice(0, 8);
  const parts = [];
  const block = (kind, b) => b && parts.push({ kind, start: b.loc.start.line, end: b.loc.end.line }); // the opening tag's line (the content starts after it) to the closing tag's
  block('template', descriptor.template); block('script', descriptor.script); block('script', descriptor.scriptSetup);
  for (const s of descriptor.styles ?? []) block('style', s);
  for (const s of descriptor.customBlocks ?? []) block('custom', s);
  const lang = (descriptor.scriptSetup ?? descriptor.script)?.lang ?? 'js';
  let code, map;
  if (descriptor.script || descriptor.scriptSetup) {
    // the production build's form (@vitejs/plugin-vue, isProd): the template inlined as the render function `setup` returns
    const r = sfc.compileScript(descriptor, { id, inlineTemplate: true, isProd: true, sourceMap: true, fs: sideFs });
    code = r.content; map = r.map;
    // the TypeScript form wraps the component's options in the type helper `defineComponent` (compileScript, isTS), which
    // returns an options object as it is (runtime-core: `isFunction(options) ? ... : options`): the helper's name is
    // blanked, every position kept, so the default export is the options literal itself and its members (`setup`, which
    // holds the script's top level and returns the render) are units as an exported literal's are (common.mjs
    // literalMemberUnits); the run never meets the package's handle in its place
    code = code.replace(/(export default \/\*@__PURE__\*\/)(_defineComponent)(\(\{)/, (_, a, b, c) => a + ' '.repeat(b.length) + c);
  } else if (descriptor.template) {
    const r = sfc.compileTemplate({ source: descriptor.template.content, filename, id, isProd: true, inMap: descriptor.template.map, compilerOptions: { mode: 'module' } });
    if (r.errors?.length) throw new Error(String(r.errors[0].message ?? r.errors[0]));
    code = r.code; map = r.map;
  } else throw new Error('no script and no template');
  return { code, ext: /^tsx?$/.test(lang) ? `.${lang}` : '.js', segments: decodeMappings(map?.mappings), parts };
}

function compileSvelte(c, root, rel, text) {
  const svelte = c.module;
  const major = Number(String(svelte.VERSION ?? c.version ?? '5').split('.')[0]);
  // the server form is the unit source: the component as a function of its props that renders text (no browser in
  // the run); the client form names the lines the browser's module carries (an event handler, an effect): a line only
  // the client form carries is no line of the unit source, and keeps a reason of its own
  const server = svelte.compile(text, { filename: rel, generate: major >= 5 ? 'server' : 'ssr', dev: false });
  const client = svelte.compile(text, { filename: rel, generate: major >= 5 ? 'client' : 'dom', dev: false });
  // the component's code only the browser runs, read from the compiler's own syntax tree: an event attribute (`onclick`),
  // an event, action, transition, animation or attachment directive, `bind:this`, an `$effect` rune; the server form
  // drops them. An edit whose changed columns meet one of these ranges is code only the browser runs
  const browserRanges = [];
  const BROWSER = new Set(['OnDirective', 'UseDirective', 'TransitionDirective', 'AnimateDirective', 'AttachTag', 'EventHandler', 'Action', 'Transition', 'Animation']);
  const seen = new Set();
  const visit = (n) => {
    if (!n || typeof n !== 'object' || seen.has(n)) return;
    seen.add(n);
    if (Array.isArray(n)) { n.forEach(visit); return; }
    const t = n.type, named = (x) => x && ((x.type === 'Identifier' && x.name.startsWith('$effect')) || (x.type === 'MemberExpression' && named(x.object)));
    if (Number.isFinite(n.start) && Number.isFinite(n.end) && (BROWSER.has(t) || (t === 'Attribute' && /^on/i.test(n.name ?? '') && n.value !== true) || ((t === 'BindDirective' || t === 'Binding') && n.name === 'this') || (t === 'CallExpression' && named(n.callee)))) browserRanges.push([n.start, n.end]);
    for (const k of Object.keys(n)) if (k !== 'parent' && k !== 'metadata') visit(n[k]);
  };
  try { visit(major >= 5 ? svelte.parse(text, { modern: true }) : svelte.parse(text)); } catch { /* the compile above parsed it */ }
  const ast = svelte.parse(text);
  const parts = [];
  const add = (kind, n) => n && Number.isFinite(n.start) && parts.push({ kind, start: lineOf(text, n.start), end: lineOf(text, n.end) });
  add('style', ast.css); add('script', ast.instance); add('script', ast.module);
  return { code: server.js.code, ext: '.js', segments: decodeMappings(server.js.map?.mappings), parts, browserRanges, otherForm: hash(client.js.code) };
}

// the part of a component line: 'style' (a style block), 'custom' (a custom block), else 'code' (script or template)
export function partOf(comp, line) {
  const p = comp.parts?.find((x) => x.start <= line && line <= x.end && (x.kind === 'style' || x.kind === 'custom'));
  return p ? p.kind : 'code';
}

// the spans [start, end) of the emitted text that component line `line` maps to (each segment runs to the next one on
// its emitted line, or the line's end)
export function spansOfLine(comp, line) {
  const starts = lineStarts(comp.code), out = [];
  comp.segments.forEach((segs, i) => {
    for (let k = 0; k < segs.length; k++) {
      if (segs[k][1] !== line) continue;
      const lineEnd = (starts[i + 1] ?? comp.code.length + 1) - 1;
      const a = starts[i] + segs[k][0], b = k + 1 < segs.length ? starts[i] + segs[k + 1][0] : lineEnd;
      if (b > a) out.push([a, b]);
    }
  });
  return mergeSpans(out);
}
const mergeSpans = (spans) => { const s = spans.sort((x, y) => x[0] - y[0]), out = []; for (const x of s) { const l = out[out.length - 1]; if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else out.push([...x]); } return out; };
function lineStarts(code) {
  const out = [0]; for (let i = 0; i < code.length; i++) if (code.charCodeAt(i) === 10) out.push(i + 1);
  return out;
}

// the component lines an emitted line range [a, b] holds: the least and the greatest component line any segment of those
// emitted lines maps to; a range with no mapped segment takes the nearest mapped emitted line before it (else after it)
export function componentLines(comp, a, b) {
  let lo = Infinity, hi = -Infinity;
  for (let i = Math.max(1, a); i <= Math.min(b, comp.segments.length); i++) for (const [, l] of comp.segments[i - 1] ?? []) if (l) { lo = Math.min(lo, l); hi = Math.max(hi, l); }
  if (lo !== Infinity) return [lo, hi];
  const near = (from, step) => { for (let i = from; i >= 1 && i <= comp.segments.length; i += step) { const l = (comp.segments[i - 1] ?? []).find((s) => s[1])?.[1]; if (l) return l; } return null; };
  const l = near(a - 1, -1) ?? near(b + 1, 1) ?? 1;
  return [l, l];
}

// a lean row of a component file mapped to the component's lines (`sides`: the compiled { old, new }; `texts`: the
// component's own { old, new } texts): its `lines`; every place naming the component or one of its emitted modules (the
// `.lean_<side>_<pid>_<name><ext>` siblings pr.mjs writes) with `start`/`end` (or `line`), its `text` the component's
// own lines; a hunk's `candidate`/`parent` line pairs (lane w9cw where.hunk); every `<path>:<n>` text naming the
// component or an emitted module. A place in the parent's emitted module takes the parent's map.
export function mapRow(row, rel, sides, texts = {}) {
  const name = path.basename(rel);
  const sideOfFile = (file) => { const b = path.basename(String(file)); const m = /^\.lean_(base|head)_\d+_(.*)$/.exec(b); const bare = m ? m[2] : b; if (!(bare === name || (bare.startsWith(name) && /^\.[cm]?[jt]sx?$/.test(bare.slice(name.length))))) return null; return m?.[1] === 'base' ? 'old' : 'new'; };
  const map = (side, a, b) => (sides[side] ? componentLines(sides[side], a, b) : [a, b]);
  const own = (side, a, b) => (texts[side] ?? '').split('\n').slice(a - 1, b).join('\n');
  const seen = new Set();
  const text = (t) => t.replace(/(\S*?)([^\s/:'"`()]+):(\d+)/g, (all, dir, base, n) => { const side = sideOfFile(base); return side && sides[side] ? `${rel}:${map(side, +n, +n)[0]}` : all; });
  const walk = (v, key) => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v)) { v.forEach((x, i) => { if (typeof x === 'string') v[i] = text(x); else walk(x, key); }); return; }
    const side = typeof v.file === 'string' ? sideOfFile(v.file) : null;
    if (side && sides[side]) {
      if (Number.isInteger(v.start)) { const [a, b] = map(side, v.start, Number.isInteger(v.end) ? v.end : v.start); v.start = a; if (Number.isInteger(v.end)) v.end = b; if (typeof v.text === 'string' && texts[side] != null) v.text = own(side, a, b).slice(0, Math.max(v.text.length, 200)); }
      if (Number.isInteger(v.line)) v.line = map(side, v.line, v.line)[0];
      v.file = String(v.file).replace(/[^/\\]*$/, name);
    }
    if (key === 'hunk' || key === 'before') for (const [k, s] of [['candidate', 'new'], ['parent', 'old']]) {
      const x = v.lines?.[k];
      if (Array.isArray(x) && x.length === 2 && x.every(Number.isInteger)) v.lines[k] = map(s, x[0], x[1]);
      if (key === 'before' && Number.isInteger(v[k])) v[k] = map(s, v[k], v[k])[0];
    }
    for (const k of Object.keys(v)) { if (k === 'text' && side) continue; if (typeof v[k] === 'string') v[k] = text(v[k]); else walk(v[k], k); }
  };
  if (Array.isArray(row.lines) && row.lines.length === 2 && Number.isFinite(row.lines[0])) row.lines = map(sides.new ? 'new' : 'old', row.lines[0], row.lines[1]);
  for (const k of Object.keys(row)) if (k !== 'lines' && k !== 'file') { if (typeof row[k] === 'string') row[k] = text(row[k]); else walk(row[k], k); }
  return row;
}
const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A bounded PASS of a component's unit rests on the run reaching the changed code. The run is the server form (svelte)
// or the render (vue): code only the browser calls (a handler the template wires, a callback a browser API takes) is
// declared there and never run, so "no difference on the inputs drawn" says nothing of it. A PASS-bounded row whose
// lane B reached fewer of the changed statements than it targeted (certificate lanes.B.bound.search.statements) is ASK
// `component code the run never reached`, never the same. LEAN_BREAK=hs-components-unreached: the PASS-bounded kept.
export function unreachedComponent(row) {
  if (row.verdict !== 'PASS-bounded' || broken('hs-components-unreached')) return row;
  const st = row.certificate?.lanes?.B?.bound?.search?.statements;
  if (!st || !(Number(st.targets) > Number(st.reached ?? 0))) return row;
  row.verdict = 'ASK';
  row.reason = `component code the run never reached: ${st.reached ?? 0} of ${st.targets} changed statement(s) completed on no input (the server render and the render run no browser path)` + (row.reason ? `; ${row.reason}` : '');
  return row;
}
