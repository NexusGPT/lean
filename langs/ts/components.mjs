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
import { fileURLToPath, pathToFileURL } from 'node:url';
import { broken } from './break.mjs';
import { spawn, spawnSync } from 'node:child_process';
import os from 'node:os';
import { hostRealmClosed } from './exec/closed-host.mjs';
import { netMode, netFlags } from './exec/net-deny.mjs';

const require = createRequire(import.meta.url);
const hash = (v) => createHash('sha256').update(v).digest('hex');

export const COMPILERS = [
  { ext: '.vue', setupMember: 'setup', name: 'vue', modules: ['vue/compiler-sfc', '@vue/compiler-sfc'], packageNames: ['vue', '@vue/compiler-sfc'], compile: compileVue, styles: (c, root, rel, text, read) => vueStyles(c, root, rel, text, read) },
  // (m-hard-ask, design/component-render.md) render: the compiler's public server entry, (component, { props }) -> the
  // rendered text at `out`, from the major version `min` on; a component is tested through it, never by its compiled function
  { ext: '.svelte', name: 'svelte', modules: ['svelte/compiler'], packageNames: ['svelte'], compile: compileSvelte, render: { module: 'svelte/server', name: 'render', out: 'body', min: 5 }, styles: (c, root, rel, text) => svelteStyles(c, rel, text), browserNodes: ['OnDirective', 'UseDirective', 'TransitionDirective', 'AnimateDirective', 'AttachTag', 'EventHandler', 'Action', 'Transition', 'Animation'], componentTags: ['Component', 'SvelteComponent', 'SvelteSelf', 'InlineComponent'], browserRune: '$effect' }, // (lane m-reach) styles: its stylesheet reading; browserNodes, componentTags, browserRune: its syntax tree's code only the browser runs, its component tags, the rune of an effect
];
export const COMPONENT_FILE = new RegExp(`(?:${COMPILERS.map((c) => c.ext.replace('.', '\\.')).join('|')})$`, 'i'); export const COMPONENT_INFIX = new RegExp(`\\.(?:${[...COMPILERS.map((c) => c.ext.slice(1)), 'd'].join('|')})$`), COMPONENT_EXTS = COMPILERS.map((c) => c.ext.slice(1)), STYLE_PACKAGE_PREFIX = /^~/; // STYLE_PACKAGE_PREFIX: a stylesheet's load of a package (`@use '~pkg/x'`, the webpack sass-loader form) // (lane m-reach) a stem's component or declaration infix (`Foo.svelte.ts`, `x.d.ts`), and the component extensions, for pr.mjs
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
// (the lead's ruling of 22 Nov, design/host-closed.md "a preview loads nothing of the repository") a preview starts no closed
// second process (exec/closed-host.mjs startClosed runsCode false), so it loads NO code of the repository or its install:
// this is the one place lean resolves a component compiler from the repository (a style preprocessor too, through it), and
// in a preview it refuses and says so; the component file's edits name the reason, no unit of it is listed.
// LEAN_BREAK=preview-loads-nothing: the compiler resolved and loaded in a preview too, as before
let previewOnly = false;
export function previewLoadsNothing(on = true) { previewOnly = !!on && !broken('preview-loads-nothing'); }
export const PREVIEW_REASON = 'a preview loads no compiler of the repository: the component file is read as text, its units are not listed before a run';
export function compilerFor(root, rel, read) {
  if (previewOnly) return { reason: PREVIEW_REASON };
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
  // (m-hard-ask, design/component-source.md) the component's own imports, as a last statement of its emitted module (a
  // regular expression literal: a no-op; the loader drops comments): the loader reads them where it meets an import
  // (exec/new-unit.mjs compilerOnly), in every copy of the module lean makes, a mutant's too
  if (!broken('component-source') && c.entry.render && typeof out.code === 'string') out = { ...out, code: `${out.code}${out.code.endsWith('\n') ? '' : '\n'}${componentImportsLine(text)}\n` }; // (m-hard-ask) a compiler with a render entry only
  // (m-hard-ask, design/component-render.md) the component rendered from its props through the row's public entry: an exported
  // function of the emitted module (`__lean_rendered(props)`), lean's unit for the component's rendering. Appended after the
  // last line, so no line of the emitted module moves. LEAN_BREAK=component-render: none
  const rr = c.entry.render, major = Number(String(c.version ?? '').split('.')[0]);
  const dn = typeof out.code === 'string' ? /export default function ([A-Za-z_$][\w$]*)\s*\(/.exec(out.code) : null;
  if (!broken('component-render') && rr && dn && !(major < rr.min)) out = { ...out, code: `${out.code}import { ${rr.name} as __lean_render } from ${JSON.stringify(rr.module)};\nexport function ${RENDERED}(props) { return __lean_render(${dn[1]}, { props }).${rr.out}; }\n`, rendered: { ...rr, component: dn[1] } };
  compiled.set(key, out);
  return out;
}
export const RENDERED = '__lean_rendered'; // (m-hard-ask, design/component-render.md) the emitted module's rendering of its component
export const componentSetupMember = file => entryOf(file)?.setupMember;
export const renderEntryOf = (file) => { const e = entryOf(String(file ?? '').replace(/\.[cm]?[jt]sx?$/, '')); return e?.render ?? null; };
export const RENDER_MODULES = new Set(COMPILERS.map((c) => c.render?.module).filter(Boolean));
export const COMPONENT_IMPORTS = /\/lean-component-imports-([A-Za-z0-9_-]*)\//g;
export const componentImportsLine = (text) => `/lean-component-imports-${Buffer.from(JSON.stringify([...new Set([...String(text).matchAll(/\b(?:from|import)\s*\(?\s*['"]([^'"\n]+)['"]/g)].map((x) => x[1]))])).toString('base64url')}/;`;
export const componentImportsOf = (b64) => { try { const v = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8')); return Array.isArray(v) ? v : null; } catch { return null; } };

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
  const BROWSER = new Set(c.entry.browserNodes); // (lane m-reach) the compiler's row (COMPILERS)
  const COMPONENT_TAGS = new Set(c.entry.componentTags), props = new Set();
  const seen = new Set();
  const visit = (n) => {
    if (!n || typeof n !== 'object' || seen.has(n)) return;
    seen.add(n);
    if (Array.isArray(n)) { n.forEach(visit); return; }
    const t = n.type, named = (x) => x && ((x.type === 'Identifier' && x.name.startsWith(c.entry.browserRune)) || (x.type === 'MemberExpression' && named(x.object)));
    // (lane p-components, design/component-handler-props.md) an `on...` attribute of a component tag is a prop: the
    // server form hands it to the child as any other prop (`Button($$renderer, { onclick: previous })`), so the importer's
    // run reads it; only a DOM element's `on...` attribute is a listener the server drops. LEAN_BREAK=component-handler-props
    if (COMPONENT_TAGS.has(t) && !broken('component-handler-props')) for (const a of n.attributes ?? []) if (a?.type === 'Attribute') props.add(a);
    if (Number.isFinite(n.start) && Number.isFinite(n.end) && (BROWSER.has(t) || (t === 'Attribute' && /^on/i.test(n.name ?? '') && n.value !== true && !props.has(n)) || ((t === 'BindDirective' || t === 'Binding') && n.name === 'this') || (t === 'CallExpression' && named(n.callee)))) browserRanges.push([n.start, n.end]);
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

// A bounded PASS of a component's unit rests on the run reaching the changed code: reach-row.mjs reachRule, the one rule
// for every row (lane hs-reach-honest folded this file's unreachedComponent into it).

// (lane p-components, design/component-stylesheet.md) A component's style blocks as the repository's compiler emits
// them: the stylesheet the page applies, one CSS text per side, or { reason } (no preprocessor, a block the compiler
// rejects). Vue: each block through `compileStyle` (its `lang` preprocessed by the preprocessor that resolves from the
// component's folder, as the build's; a scoped block keyed by one fixed id, a module block's class names kept as
// written: the hash the build gives them is a function of the names, the same on both sides); a file the preprocessor
// loads (`@use`, `@import`) is the side's own (`read`). Svelte: the client compile's external CSS, its scope hash fixed.
// LEAN_BREAK=component-stylesheet: no style is compiled (every style edit `component style`, ASK).
const styleCache = new Map();
export function componentStyles(root, rel, text, read) {
  if (broken('component-stylesheet')) return { reason: 'component style' };
  read = readOf(root, read);
  const c = compilerFor(root, rel, read);
  if (c.reason || !c.module) return { reason: c.reason ?? 'component style' };
  const key = hash(JSON.stringify([c.file, rel, text, read.side ?? null]));
  if (styleCache.has(key)) return styleCache.get(key);
  let out;
  try { out = { css: c.entry.styles(c, root, rel, text, read), compiler: `${c.entry.name}${c.version ? ' ' + c.version : ''}` }; }
  catch (e) { const at = e.span?.text ?? e.cause?.span?.text; out = { reason: e.styleReason ?? `component style compile failed (${c.entry.name}${c.version ? ' ' + c.version : ''}): ${String(e.message).split('\n')[0].slice(0, 200)}${at ? ` at \`${String(at).slice(0, 120)}\`` : ''}` }; }
  styleCache.set(key, out);
  return out;
}

const BUILD_TOOLS = ['vite'];
const PREPROCESSORS = { scss: ['sass', 'sass-embedded'], sass: ['sass', 'sass-embedded'], less: ['less'], styl: ['stylus'], stylus: ['stylus'] };
function vueStyles(c, root, rel, text, read) {
  const sfc = c.module, filename = path.join(path.resolve(root), rel);
  const from = createRequire(path.join(path.dirname(filename), '__lean_component__.js'));
  const { descriptor } = sfc.parse(text, { filename });
  const out = [];
  for (const s of descriptor.styles ?? []) {
    if (s.src) throw Object.assign(new Error('src'), { styleReason: 'component style from another file (src)' });
    let load = null;
    // (lane m-hard-ask, design/style-child.md) a scss or sass block in a process that makes no code from text (the closed
    // host): the compiler runs in the stylesheet child, the one process started without that flag, on data only
    const child = /^s[ac]ss$/.test(s.lang ?? '') && hostRealmClosed() && !broken('style-child');
    if (child) load = { name: 'sass', module: childSass(root, read, filename) };
    if (s.lang && s.lang !== 'css' && !child) {
      const names = PREPROCESSORS[s.lang] ?? [s.lang];
      // as the build resolves it: from the component's folder, else from the build tool's own package (Vite loads a
      // preprocessor from the project root and falls back to its own location: a package that declares none uses the one
      // its Vite was installed with)
      const at = [from, ...BUILD_TOOLS.flatMap((t) => { try { return [createRequire(fs.realpathSync(from.resolve(t)))]; } catch { return []; } })];
      for (const r of at) { for (const m of names) { try { load = { name: m, module: r(m) }; break; } catch { /* the next name */ } } if (load) break; }
      if (!load) throw Object.assign(new Error('pre'), { styleReason: `component style preprocessor not installed: ${names.join(' or ')} does not resolve from ${path.dirname(rel) || '.'}` });
    }
    const r = sfc.compileStyle({ source: s.content, filename, id: 'data-v-lean', scoped: !!s.scoped, isProd: true, preprocessLang: s.lang,
      preprocessOptions: /^s[ac]ss$/.test(s.lang ?? '') && !child ? { importer: sideImporter(root, read), importers: [sideImporter(root, read)] } : undefined,
      preprocessCustomRequire: (id) => (load && (id === 'sass' || id === s.lang || id === load.name) ? load.module : require(id)) });
    if (r.errors?.length) { const e0 = r.errors[0]; throw Object.assign(new Error(String(e0?.message ?? e0)), e0?.styleReason ? { styleReason: e0.styleReason } : {}); }
    out.push(r.code);
  }
  return out.join('\n');
}
// (lane m-hard-ask, design/style-child.md, the lead's ruling of 22 Nov) THE STYLESHEET CHILD. The scss compiler makes code
// from a string while it loads (its compiled Dart runtime's exception class), which the closed host refuses; the flag stays
// on every process that runs code under check, so the compile runs in a child started without it and with every other
// limit lean gives its workers: Node's permission mode reading lean's own tree and the compiler's folders only (no file of
// the repository: the stylesheets are handed as text), no write, no child process, no worker, the network as LEAN_NET says.
// - The compiler is loaded from LEAN_COMPONENT_MODULES only; unset, the block's reason says so.
// - The child's input and output are data (exec/style-child.mjs). Each load the compile asks for is answered here, by the
//   side importer below (the side's own files, the project's module map): a stylesheet inside the side's tree is handed
//   as text; one that leaves the tree (a path outside it, an install folder) is not followed and the reason says so; the
//   child then starts again with the answer (at most STYLE_ROUNDS loads).
// - Bounds: the child's processor time (read from the system at each STYLE_POLL_MS, killed past STYLE_CPU_MS; a wall
//   guard of FAR_GUARD times that) and its output's size (STYLE_OUTPUT_MAX bytes). A kill or an error is the block's reason.
// - A preview compiles no stylesheet, so it starts no child (its audit stands). LEAN_BREAK=style-child: the compile in this
//   process, as before (it fails under the closed host: component style ASK).
// LEAN_STYLE_TEST_FAULT=spin (a test's injection): the child spins and the bound is STYLE_TEST_CPU_MS of processor time.
export const STYLE_CPU_MS = 20000, STYLE_TEST_CPU_MS = 300, STYLE_OUTPUT_MAX = 8 * 1024 * 1024, STYLE_ROUNDS = 64, STYLE_POLL_MS = 20, STYLE_FAR_GUARD = 10;
const STYLE_CHILD = fileURLToPath(new URL('./exec/style-child.mjs', import.meta.url)), leanTree = path.dirname(fileURLToPath(import.meta.url));
// the folders the child may read: lean's own tree, the compiler folder and the real folders its packages link to
function styleReads(modules) {
  const out = [leanTree, path.resolve(modules)];
  try { out.push(fs.realpathSync(modules)); } catch { /* as named */ }
  try {
    const real = fs.realpathSync(path.join(modules, 'sass')), at = real.indexOf(`${path.sep}.pnpm${path.sep}`);
    out.push(at >= 0 ? real.slice(0, at + 6) : path.dirname(real));
  } catch { /* the child says the compiler does not load */ }
  return [...new Set(out)];
}
// the processor time of a child and whether it ended (a zombie: this process reaps it only after this synchronous wait),
// read from the system (/proc on Linux); null where there is no such reading
const procOf = (pid) => {
  let t; try { t = fs.readFileSync(`/proc/${pid}/stat`, 'utf8'); } catch { return null; }
  const rest = t.slice(t.lastIndexOf(')') + 2).split(' ');
  return { ended: rest[0] === 'Z' || rest[0] === 'X', cpuMs: (Number(rest[11]) + Number(rest[12])) * 10 };
};
function styleChildRun(input) {
  const spin = process.env.LEAN_STYLE_TEST_FAULT === 'spin', bound = spin ? STYLE_TEST_CPU_MS : STYLE_CPU_MS;
  const flags = ['--permission', ...styleReads(input.compiler).map((p) => `--allow-fs-read=${p}`), ...netFlags(netMode())];
  const env = { LEAN_NET: netMode(), ...(spin ? { LEAN_STYLE_TEST_FAULT: 'spin' } : {}) };
  const text = JSON.stringify(input);
  if (!fs.existsSync('/proc/self/stat')) { // no processor reading here: the output bound and the wall guard only
    const r = spawnSync(process.execPath, [...flags, STYLE_CHILD], { input: text, env, encoding: 'utf8', maxBuffer: STYLE_OUTPUT_MAX, timeout: bound * STYLE_FAR_GUARD, killSignal: 'SIGKILL' });
    if (r.error || r.signal) return { reason: `component style: the stylesheet child stopped (${r.error?.code ?? r.signal})` };
    try { return JSON.parse(r.stdout); } catch { return { reason: `component style: the stylesheet child ended with no answer: ${String(r.stderr).trim().split('\n').pop()?.slice(0, 200) ?? ''}` }; }
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-style-'));
  try {
    const inF = path.join(tmp, 'in.json'), outF = path.join(tmp, 'out.json'), errF = path.join(tmp, 'err.txt');
    fs.writeFileSync(inF, text);
    const fin = fs.openSync(inF, 'r'), fout = fs.openSync(outF, 'w'), ferr = fs.openSync(errF, 'w');
    let child;
    try { child = spawn(process.execPath, [...flags, STYLE_CHILD], { stdio: [fin, fout, ferr], env }); } finally { fs.closeSync(fin); fs.closeSync(fout); fs.closeSync(ferr); }
    const cell = new Int32Array(new SharedArrayBuffer(4)), started = Date.now();
    let stop = null;
    for (;;) {
      Atomics.wait(cell, 0, 0, STYLE_POLL_MS);
      const p = procOf(child.pid);
      if (!p || p.ended) break;
      if (p.cpuMs > bound) stop = `its processor bound (${bound} ms)`;
      else if (fs.statSync(outF).size > STYLE_OUTPUT_MAX) stop = `its output bound (${STYLE_OUTPUT_MAX} bytes)`;
      else if (Date.now() - started > bound * STYLE_FAR_GUARD) stop = 'its wall guard';
      if (stop) { try { process.kill(child.pid, 'SIGKILL'); } catch { /* gone */ } break; }
    }
    if (stop) return { reason: `component style: the stylesheet child was stopped at ${stop}` };
    const out = fs.readFileSync(outF, 'utf8');
    try { return JSON.parse(out); } catch { const err = fs.readFileSync(errF, 'utf8').trim().split('\n').pop() ?? ''; return { reason: `component style: the stylesheet child ended with no answer${err ? ': ' + err.slice(0, 200) : ''}` }; }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
// (the lead's correction of 22 Nov) what the parent reads for the child: EXACTLY what the side importer followed before the
// closed host, no wider. A stylesheet file (by the extensions the compiler loads, never a script, a configuration or a
// package's code) inside the side's own tree, or a package's stylesheet in an install folder of the side, found as the
// side importer finds a bare load (packagePath: the package folder an install holds, walking up from the loading file,
// a link followed to its real folder). Anything else (a relative load out of the tree, an absolute path elsewhere) is not
// followed. The parent reads the text and hands it as data: the child reads nothing of the repository or of an install.
const STYLE_FILE = /\.(?:scss|sass|css)$/i;
function followed(base, from, url, abs) {
  if (!STYLE_FILE.test(abs)) return false;
  const rel = path.relative(base, abs);
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) return true; // the side's tree, its install folders inside it too
  if (/^\.{0,2}\//.test(url) || url.startsWith('file:')) return false; // a relative or absolute load out of the tree
  const name = url.replace(STYLE_PACKAGE_PREFIX, ''), segs = name.split('/'), n = name.startsWith('@') ? 2 : 1;
  if (segs.length <= n) return false;
  const pkg = packagePath(base, path.dirname(from), segs.slice(0, n).join('/'));
  if (!pkg) return false;
  const inPkg = path.relative(pkg, abs);
  return !!inPkg && !inPkg.startsWith('..') && !path.isAbsolute(inPkg); // a file of the package an install folder of the side holds
}
// the module the style compile is handed for `sass` in the closed host: its compileString runs the child and answers the
// child's loads from the side (sideImporter), the side's own tree only
function childSass(root, read, filename) {
  const reason = (r) => Object.assign(new Error(r), { styleReason: r });
  return {
    compileString(data, opts = {}) {
      const modules = process.env.LEAN_COMPONENT_MODULES;
      if (!modules) throw reason('component style: no compiler folder for the stylesheet child (LEAN_COMPONENT_MODULES is unset)');
      const imp = sideImporter(root, read), base = path.resolve(root), files = Object.create(null), resolved = Object.create(null);
      const syntax = opts.indentedSyntax || opts.syntax === 'indented' ? 'indented' : 'scss';
      for (let round = 0; round <= STYLE_ROUNDS; round++) {
        const r = styleChildRun({ compiler: modules, syntax, filename, data: String(data), files, resolved });
        if (r.reason) throw reason(r.reason);
        if (r.ok) return { css: r.css, loadedUrls: (r.loaded ?? []).map((f) => pathToFileURL(f)) };
        if (!r.need) throw reason(`component style compile failed: ${r.error}`);
        const { from, url } = r.need, key = r.need.key;
        let u = null; try { u = imp.canonicalize(url, { containingUrl: pathToFileURL(from) }); } catch { u = null; }
        if (!u) { resolved[key] = null; continue; }
        const abs = fileURLToPath(u);
        if (!followed(base, from, url, abs)) throw reason(`component style import not followed: \`${url}\` leaves the side's own tree and its install folders`);
        const t = imp.load(u);
        if (!t) { resolved[key] = null; continue; }
        files[abs] = t.contents; resolved[key] = abs;
      }
      throw reason(`component style: more than ${STYLE_ROUNDS} loads`);
    },
  };
}
// a sass importer reading the side's own files: a relative load against the file that loads it, as sass resolves one
// (`x` -> x.scss, _x.scss, x.sass, x.css, x/index.scss, x/_index.scss); a path under an install is read from the disk
function sideImporter(root, read) {
  const base = path.resolve(root);
  const text = (abs) => { const r = path.relative(base, abs); if (!r.startsWith('..') && !path.isAbsolute(r) && !r.split(path.sep).includes('node_modules')) return read(r.split(path.sep).join('/')); try { return fs.readFileSync(abs, 'utf8'); } catch { return null; } };
  const found = (want) => {
    if (!want) return null;
    const dir = path.dirname(want), b = path.basename(want);
    const tries = /\.(s[ac]ss|css)$/.test(b) ? [want, path.join(dir, '_' + b)] : ['.scss', '.sass', '.css'].flatMap((x) => [path.join(dir, b + x), path.join(dir, '_' + b + x)]).concat(['.scss', '.sass', '.css'].flatMap((x) => [path.join(want, 'index' + x), path.join(want, '_index' + x)]));
    for (const t of tries) if (text(t) != null) return pathToFileURL(t);
    return null;
  };
  // (lane p-components, design/component-stylesheet.md, paths) a bare load the install holds no file for, read through
  // the project's own module map: the `paths` of the nearest tsconfig.json above the loading file (its `extends` chain
  // followed, a relative one on the side, a package one in the install), as the compiler resolves a module name: an
  // exact key, or one `*` whose match fills the target's. Every target, in order. LEAN_BREAK=component-stylesheet-paths
  const projectPaths = (from, url) => {
    let cfg = null;
    for (let dir = from; !path.relative(base, dir).startsWith('..'); dir = path.dirname(dir)) { const f = path.join(dir, 'tsconfig.json'); if (text(f) != null) { cfg = f; break; } if (dir === base) break; }
    const ts = require('./vendor/typescript/lib/typescript.js');
    let paths = null, at = null;
    for (let f = cfg, n = 0; f && n < 8 && !paths; n++) {
      const t = text(f); if (t == null) break;
      const j = ts.parseConfigFileTextToJson(f, t).config ?? {};
      const o = j.compilerOptions ?? {};
      if (o.paths) { paths = o.paths; at = path.resolve(path.dirname(f), o.baseUrl ?? '.'); break; }
      const ext = Array.isArray(j.extends) ? j.extends[0] : j.extends;
      if (typeof ext !== 'string') break;
      f = /^\.{0,2}\//.test(ext) ? path.resolve(path.dirname(f), ext) : packagePath(base, path.dirname(f), ext);
      if (f && !/\.json$/.test(f) && text(f) == null) f += '.json';
    }
    if (!paths) return [];
    const out = [];
    for (const [key, targets] of Object.entries(paths)) {
      const star = key.indexOf('*');
      const m = star < 0 ? (key === url ? '' : null) : url.startsWith(key.slice(0, star)) && url.endsWith(key.slice(star + 1)) && url.length >= key.length - 1 ? url.slice(star, url.length - (key.length - star - 1)) : null;
      if (m === null) continue;
      for (const t of [].concat(targets)) out.push(path.resolve(at, String(t).replace('*', m)));
    }
    return out;
  };
  return {
    canonicalize(url, ctx) {
      const at = ctx?.containingUrl?.protocol === 'file:' ? fileURLToPath(ctx.containingUrl) : null;
      if (url.startsWith('file:')) return found(fileURLToPath(url));
      if (!at || /^[a-z]+:/i.test(url)) return null;
      // relative to the loading file first (sass hands `./x` on as `x`), then a bare load as a package
      if (/^\.{0,2}\//.test(url)) return found(path.resolve(path.dirname(at), url));
      return found(path.resolve(path.dirname(at), url)) ?? found(packagePath(base, path.dirname(at), url.replace(STYLE_PACKAGE_PREFIX, ''))) ?? (broken('component-stylesheet-paths') ? null : projectPaths(path.dirname(at), url).map(found).find(Boolean) ?? null);
    },
    load(u) { const f = fileURLToPath(u), t = text(f); return t == null ? null : { contents: t, syntax: f.endsWith('.sass') ? 'indented' : f.endsWith('.css') ? 'css' : 'scss' }; },
  };
}
// a bare load (`pkg/css/x`, `@scope/pkg/x`) as the build's resolver finds it: the package folder an install holds
// (node_modules, walking up from the loading file's folder). A workspace package's link leads out of every node_modules
// folder: that folder is the repository's own (its path under the install's root, which the linked node_modules
// folder's own path gives), read from the side as every file of the repository is
function packagePath(base, from, url) {
  const segs = url.split('/'), n = url.startsWith('@') ? 2 : 1;
  if (segs.length < n) return null;
  for (let dir = from; ; dir = path.dirname(dir)) {
    const p = path.join(dir, 'node_modules', ...segs.slice(0, n));
    let link = null; try { link = fs.lstatSync(p); } catch { /* none here */ }
    if (link) {
      // a link is followed by its text: a workspace package's folder in the install holds no file, and may not exist
      let real, nm;
      try { real = link.isSymbolicLink() ? path.resolve(fs.realpathSync(path.dirname(p)), fs.readlinkSync(p)) : fs.realpathSync(p); nm = fs.realpathSync(path.join(dir, 'node_modules')); } catch { return null; }
      const rel = path.relative(base, path.join(dir, 'node_modules'));
      const installRoot = !rel.startsWith('..') && nm.endsWith(path.sep + rel) ? nm.slice(0, -rel.length - 1) : null;
      const inRoot = installRoot && path.relative(installRoot, real);
      if (inRoot && !inRoot.startsWith('..') && !inRoot.split(path.sep).includes('node_modules')) return path.join(base, inRoot, ...segs.slice(n));
      return path.join(real, ...segs.slice(n));
    }
    if (dir === path.dirname(dir)) return null;
  }
}
function svelteStyles(c, rel, text) {
  const svelte = c.module, major = Number(String(svelte.VERSION ?? c.version ?? '5').split('.')[0]);
  const r = svelte.compile(text, { filename: rel, generate: major >= 5 ? 'client' : 'dom', dev: false, css: major >= 4 ? 'external' : false, cssHash: () => 'svelte-lean' });
  return r.css?.code ?? '';
}

// A compiled stylesheet as its rules in order: [{ at: [the enclosing at-rule preludes], selector, decls: [[property,
// value, important]] }], comments and whitespace aside (a declaration outside every rule, as in `@font-face`, belongs to
// its at-rule). Plain CSS (the compiler's output): strings, comments, parentheses and braces are the only structure read.
export function cssRules(css) {
  const t = String(css ?? ''), rules = [], stack = [];
  let buf = '', quote = null, paren = 0, decls = null;
  const norm = (s) => s.replace(/\s+/g, ' ').replace(/\s*([,>+~])\s*/g, '$1').trim();
  const decl = (s) => { s = s.trim(); if (!s) return; const k = s.indexOf(':'); if (k < 0) { (decls ??= []).push([norm(s), '', false]); return; } let v = s.slice(k + 1).replace(/\s+/g, ' ').trim(); const imp = /!\s*important$/i.test(v); if (imp) v = v.replace(/\s*!\s*important$/i, ''); (decls ??= []).push([s.slice(0, k).trim().toLowerCase().startsWith('--') ? s.slice(0, k).trim() : s.slice(0, k).trim().toLowerCase(), v, imp]); };
  const flush = () => { if (decls?.length) { const top = stack[stack.length - 1]; rules.push({ at: stack.filter((x) => x.at).map((x) => x.prelude), selector: top && !top.at ? top.prelude : '', decls }); } decls = null; };
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (quote) { buf += ch; if (ch === '\\') buf += t[++i] ?? ''; else if (ch === quote) quote = null; continue; }
    if (ch === '/' && t[i + 1] === '*') { const e = t.indexOf('*/', i + 2); i = e < 0 ? t.length : e + 1; buf += ' '; continue; }
    if (ch === '"' || ch === "'") { quote = ch; buf += ch; continue; }
    if (ch === '(') paren++; else if (ch === ')') paren = Math.max(0, paren - 1);
    if (paren) { buf += ch; continue; }
    if (ch === '{') { const pre = norm(buf); buf = ''; flush(); stack.push({ prelude: pre.startsWith('@') ? pre.replace(/\s*:\s*/g, ':') : pre, at: pre.startsWith('@') }); continue; }
    if (ch === '}') { decl(buf); buf = ''; flush(); stack.pop(); continue; }
    if (ch === ';') { if (!stack.length) { const s = norm(buf); if (s) rules.push({ at: [], selector: s, decls: [] }); } else decl(buf); buf = ''; continue; }
    buf += ch;
  }
  if (buf.trim()) { const s = norm(buf); rules.push({ at: [], selector: s, decls: [] }); }
  return rules;
}

// Two compiled stylesheets compared: { same: true } when they hold the same rules in the same order, else { same: false,
// delta: [text] }: each rule one side holds and the other does not, each declaration a rule pair differs in (property:
// old -> new), and `rule order` when both hold the same rules in another order
export function compareStyles(oldCss, newCss) {
  const a = cssRules(oldCss), b = cssRules(newCss);
  const keyOf = (r) => [...r.at, r.selector].join(' › ') || '(top level)';
  if (JSON.stringify(a) === JSON.stringify(b)) return { same: true, rules: b.length };
  const show = (d) => `${d[0]}: ${d[1]}${d[2] ? ' !important' : ''}`;
  const delta = [], used = new Set();
  const byKey = (rs) => { const m = new Map(); rs.forEach((r, i) => { const k = keyOf(r); if (!m.has(k)) m.set(k, []); m.get(k).push(i); }); return m; };
  const ka = byKey(a), kb = byKey(b);
  for (const [k, is] of kb) {
    const js = ka.get(k) ?? [];
    is.forEach((i, n) => {
      const j = js[n];
      if (j === undefined) { delta.push(`${k} added { ${b[i].decls.map(show).join('; ')} }`); return; }
      used.add(j);
      const da = new Map(a[j].decls.map((d) => [d[0], d])), db = new Map(b[i].decls.map((d) => [d[0], d]));
      const parts = [];
      for (const [p, d] of db) { const o = da.get(p); if (!o) parts.push(`+${show(d)}`); else if (JSON.stringify(o) !== JSON.stringify(d)) parts.push(`${p}: ${o[1]}${o[2] ? ' !important' : ''} -> ${d[1]}${d[2] ? ' !important' : ''}`); }
      for (const [p] of da) if (!db.has(p)) parts.push(`-${p}`);
      if (!parts.length && JSON.stringify(a[j].decls) !== JSON.stringify(b[i].decls)) parts.push('declaration order');
      if (parts.length) delta.push(`${k} { ${parts.join('; ')} }`);
    });
  }
  for (const [k, js] of ka) js.forEach((j) => { if (!used.has(j)) delta.push(`${k} removed`); });
  if (!delta.length) delta.push('rule order');
  return { same: false, delta };
}
