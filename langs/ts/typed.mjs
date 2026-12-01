// The typed reading (design/w1f-module-units.md): a change whose emitted JavaScript is byte-equal on both sides is
// PASS-typed. TypeScript's emit erases types, so two programs that emit the same JavaScript run the same code: whatever
// changed (an annotation, an interface, a type-only import, a directive comment, a JSDoc type of a JavaScript file)
// changed what the checker reads, never what runs.
//
// The two sides are one program each over the same files, the project's own (its tsconfig's file list) or the changed
// files alone without one, with the project's emit options; they differ only in the changed files' texts, served at
// their real paths, so every import resolves as it does in the checkout. A file's emit can read another file's types
// (a const enum's value inlined, decorator metadata naming a type's runtime constructor, an import kept or elided by
// what the imported name is), always through an import: a changed file's verdict therefore reads the emit of every file
// that imports it, directly or through others (its importers' closure), and of every file of the program when a side of
// the changed file declares globals (a script, `declare global`, an ambient module). Every file read must emit
// byte-equal on both sides; one that differs is named.
//
//   typedReading({ root, changes: [{ rel, parent, head }], project }) -> Map rel -> { equal, files, differs, reason?, ... }
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ts, COMPILER_OPTIONS, projectless, parseProjectConfig, topLevelFunctions } from './common.mjs';
import { broken, breakList } from './break.mjs'; // the one --break convention (A6; names in tests/break.mjs)
import { projectConfigOf } from './project-config.mjs'; // the tsconfig that covers a file (lane w9cr)
import { storedReading } from './reading-store.mjs';

const hash = (v) => createHash('sha256').update(v).digest('hex');
// (lane hs-typed-memory) a measuring aid: LEAN_MEM_TRACE=<file>, one JSON line at each stage of the reading (the process's memory then)
const memAt = (at, extra = {}) => { if (!process.env.LEAN_MEM_TRACE) return; const m = process.memoryUsage(); fs.appendFileSync(process.env.LEAN_MEM_TRACE, JSON.stringify({ typed: at, s: Math.round(performance.now() / 1000), rss: m.rss, heapUsed: m.heapUsed, ...extra }) + '\n'); };
// the files of a program read beyond the changed ones are capped: past it the reading is not made (no PASS-typed)
export const TYPED_FILE_CAP = 3000;
// (the lead, design/typed-share.md) the share of the run's time budget the typed reading may take (pr.mjs hands `over`,
// the budget's own clock): past it the files and units not yet read are not decided by this reading (no PASS-typed for
// them) and go to the lanes as a file whose emit differs does. Before, the reading had no bound: on n8n#42224 (70 changed
// code files of 8 projects, 507 units) it took the run's whole budget, 1,800 and then 5,400 CPU seconds, and no unit began.
// LEAN_BREAK=typed-share: no bound, as before (tests/typed-share.mjs)
export const TYPED_SHARE = 0.25;
export const TYPED_SPENT = "the typed reading stopped at its share of the run's time budget: this file was not read";
const TEMPORARY = /(^|[\\/])\.lean_(?:head|base|values)_\d+_/; // pr.mjs's materialised sides, never a file of the project
// LEAN_BREAK (the suite's one convention, tests/w1f-module-units.mjs --break): `w1f-emit` compares nothing (the reading never decides), `w1f-closure`
// reads the changed file's own emit alone (the importers' closure removed: a type read by another file's emit is missed)

// the project's options with emit on: JavaScript only, no maps (positions are not behaviour), no comments (a comment is
// not behaviour: the ledger's inert rule), into a folder no file is read from, whatever the project says of errors
export function emitOptions(options) {
  const o = { ...options, noEmit: false, emitDeclarationOnly: false, declaration: false, declarationMap: false, sourceMap: false,
    inlineSourceMap: false, inlineSources: false, removeComments: true, noEmitOnError: false, allowJs: true, outDir: path.join(path.sep, '__lean_typed_emit__') };
  delete o.composite; delete o.incremental; delete o.tsBuildInfoFile; delete o.rootDir; delete o.declarationDir; delete o.build;
  return o;
}

// whether a side of a file declares names every file of the program sees: a script (no import or export), a
// `declare global` block, or an ambient `declare module 'x'`
function declaresGlobals(sf) {
  if (!ts.isExternalOrCommonJsModule(sf)) return true; // a CommonJS file (require, module.exports) is a module
  return sf.statements.some((st) => ts.isModuleDeclaration(st) && (st.flags & ts.NodeFlags.GlobalAugmentation || ts.isStringLiteral(st.name)));
}

// A side's file is the old program's own SourceFile when it would be read from the same text with the same parse
// settings: TypeScript keeps a file of the old program, parsed and bound, only when the host hands back that same object,
// and a fresh host parses every file anew (n8n's cli project: 4,835 files parsed and bound again for the parent side and
// for each unit's reverted head, 14-25 s and 1.5 GB each). The text is compared, so a file reused is byte-equal to the
// one a fresh host would read. LEAN_BREAK=w9f-typed-reuse reads every file anew (tests/typed-reuse-gate.mjs).
const sameParse = (sf, lang) => (typeof lang === 'object' && lang !== null
  ? sf.languageVersion === lang.languageVersion && sf.impliedNodeFormat === lang.impliedNodeFormat && (sf.jsDocParsingMode ?? ts.JSDocParsingMode.ParseAll) === (lang.jsDocParsingMode ?? ts.JSDocParsingMode.ParseAll)
  : sf.languageVersion === lang);
// the files a program with an old program took from it, those it parsed anew, and the files emitted (the suite's check
// of the reuse and of a unit's first difference, tests/typed-reuse-gate.mjs)
export const typedReuse = { reused: 0, parsed: 0, emits: 0 };
function sideProgram(options, roots, texts, oldProgram) {
  const host = ts.createCompilerHost(options, true);
  const { getSourceFile, fileExists, readFile } = host;
  const reuse = oldProgram && !broken('w9f-typed-reuse');
  // (lane hs-typed-memory) the old program is read while this one is made, never after: a program keeps its host, and a
  // host that kept the old program would keep every program before it (each with its checker) for as long as the newest
  // lives. LEAN_BREAK=hs-typed-checker keeps it, as before
  let old = oldProgram;
  host.fileExists = (f) => (texts.has(path.resolve(f)) ? texts.get(path.resolve(f)) !== null : fileExists.call(host, f));
  host.readFile = (f) => (texts.has(path.resolve(f)) ? texts.get(path.resolve(f)) ?? undefined : readFile.call(host, f));
  host.getSourceFile = (f, lang, onError, fresh) => {
    const abs = path.resolve(f);
    const text = texts.has(abs) ? texts.get(abs) : (reuse ? readFile.call(host, f) : undefined);
    if (text === null) return undefined;
    const was = reuse && old && text !== undefined ? old.getSourceFile(f) : undefined;
    if (was && !was.redirectInfo && was.text === text && sameParse(was, lang)) { typedReuse.reused++; return was; } // a redirect is the program's, never a host's
    if (oldProgram) typedReuse.parsed++;
    return texts.has(abs) ? ts.createSourceFile(f, text, lang, true) : getSourceFile.call(host, f, lang, onError, fresh);
  };
  const program = ts.createProgram({ rootNames: roots.filter((r) => texts.get(path.resolve(r)) !== null), options, host, oldProgram });
  if (!broken('hs-typed-checker')) { old = undefined; oldProgram = undefined; }
  return program;
}

// (lane hs-typed-memory, design/hs-typed-memory.md) a side read through one program, whose checker holds at most a bound.
// TypeScript type-checks every file it emits (the emit resolver's own rule: an import is kept or elided by what checking
// it marked), and the checker keeps every type it computed for as long as its program lives: on n8n's cli project the
// head's and the parent's checkers, each having emitted the 1,906 files of a changed file's reach, held 6.4 GB between
// them on top of the head readings, and each unit's reverted head as much again, until the kernel killed the worker. A
// side's reader counts the text of the files its program has checked; past TYPED_CHECK_CHARS it goes on with a fresh
// program over the same trees (sideProgram with the program as its old one: every file the same text, every SourceFile
// taken over, the language service's own reuse), so the checker's memory is the bound's, not the reach's. The emit is
// the trees' and the options' alone, so every hash and every row is the same; a renewal costs the new checker's re-check
// of what the next files read. `release` lets the program go once its last reader has its answer (the parent after the
// files' readings; the head's checker before the units, which read its hashes and its trees alone).
// LEAN_BREAK=hs-typed-checker: one program per side for the whole reading, the parent kept to the end of the group, each
// head emit read again by the units, as before (tests/hs-typed-memory.mjs). The bound weighs memory against the re-checks
// a renewal costs, which the typed reading's share of the budget pays: on n8n#42224's whole run at 3,000 CPU s, 4 M
// characters held the worker to 11.4 GB but read the cli file in 339 s wall (102 s unbounded); 8 M held it to 12.9 GB in
// 115 s (design/hs-typed-memory.md)
export const TYPED_CHECK_CHARS = Number(process.env.LEAN_TYPED_CHECK_CHARS) || 8_000_000;
export const typedRenewals = { renewed: 0 }; // the suite's check of the bound (tests/hs-typed-memory.mjs)
function sideReader(options, roots, texts, program) {
  const bounded = !broken('hs-typed-checker');
  let p = program, held = 0;
  const checked = new Set(); // the files this checker has checked (an emit or a file's diagnostics)
  const hashes = new Map(); // abs -> the hash of the file's emit (null: no emit), kept across renewals
  const r = {
    get program() { return p; },
    // before a file is checked: past the bound the next files go to a fresh checker over the same trees
    check(sf) {
      if (!bounded || !sf || checked.has(sf)) return;
      if (held > 0 && held + sf.text.length > TYPED_CHECK_CHARS) { p = sideProgram(options, roots, texts, p); checked.clear(); held = 0; typedRenewals.renewed++; }
      checked.add(sf); held += sf.text.length;
    },
    sourceFile: (abs) => p.getSourceFile(abs),
    emit(sf) { r.check(sf); return emitted(p, sf); },
    hash(abs) {
      if (!bounded) return emitHash(p, abs);
      if (!hashes.has(abs)) { const sf = p.getSourceFile(abs); hashes.set(abs, sf && !sf.isDeclarationFile ? hash(r.emit(sf).text) : null); }
      return hashes.get(abs);
    },
    know(abs, h) { if (bounded && !hashes.has(abs)) hashes.set(abs, h); }, // a hash the file's reading already has
    diagnostics(sf) { r.check(sf); return sf ? [...p.getSyntacticDiagnostics(sf), ...p.getSemanticDiagnostics(sf)].filter((d) => d.category === ts.DiagnosticCategory.Error).length : 0; },
    renew() { if (bounded && held) { p = sideProgram(options, roots, texts, p); checked.clear(); held = 0; } }, // the trees kept, the checker let go
    release() { if (bounded) p = null; },
  };
  return r;
}

// the JavaScript a program emits for one source file: every output it writes, named relative to the emit folder
function emitted(program, sf) {
  typedReuse.emits++;
  const out = [];
  const r = program.emit(sf, (name, text) => { out.push([name, text]); });
  out.sort((a, b) => a[0].localeCompare(b[0]));
  return { text: out.map(([n, t]) => `//# ${path.basename(n)}\n${t}`).join('\n'), skipped: r.emitSkipped };
}

// (lane r3-outside, design/new-types-comments.md) an added file's types unit whose own text, taken out, changes only its
// file's emit: what differs is read by form. The emit already drops comments (removeComments), but keeps two kinds the
// unit's text may hold: a shebang line and a pinned `/*! ... */` comment. With both normalised away (and blank lines),
// equal emits leave three cases:
// - the head's emit starts with a shebang the reverted one lacks: the shell reads it to run the file (open, named);
// - a comment of the file holds a form a tool of the build or test chain reads (TOOL_READ_COMMENTS), or the file's code
//   reads a function's own source text (FUNCTION_SOURCE): open, named;
// - else the difference is comments the runtime does not read (license, description JSDoc): the unit is equal, `comments`.
// Emits that still differ, and differ only in `__metadata("design:...")` lines under emitDecoratorMetadata, are named as
// the annotations reaching the emit as design:type metadata. Any other difference keeps the reading as before.
// LEAN_BREAK=new-types-comments: none of this, as before
export const TOOL_READ_COMMENTS = [ // what reads it: a transform, a test runner, a bundler, a coverage tool, a debugger
  ['a file pragma (the JSX transform, the test runner, Flow)', /@jsx(?:ImportSource|Frag|Runtime)?\b|@(?:vitest|jest)-environment\b|@flow\b/],
  ["a bundler's magic comment", /webpack(?:ChunkName|Ignore|Mode|Prefetch|Preload|Include|Exclude|Exports)\b|@vite-ignore\b|[#@]__PURE__|@__NO_SIDE_EFFECTS__/],
  ['a coverage or source-map directive', /\b(?:istanbul|c8|v8)\s+ignore\b|[#@]\s*source(?:Mapping)?URL\s*=/],
];
const commentsOf = (text) => {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.JSX, text), out = [];
  for (let k = scanner.scan(); k !== ts.SyntaxKind.EndOfFileToken; k = scanner.scan()) if (k === ts.SyntaxKind.SingleLineCommentTrivia || k === ts.SyntaxKind.MultiLineCommentTrivia) out.push(scanner.getTokenText());
  return out;
};
// a read of a function's own source text: Function.prototype.toString, or `.toString()` called on a name the file binds to a function
function readsFunctionSource(sf) {
  const fns = new Set();
  const seen = (n) => {
    if ((ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n)) && n.name) fns.add(n.name.text);
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer) || ts.isClassExpression(n.initializer))) fns.add(n.name.text);
    ts.forEachChild(n, seen);
  };
  seen(sf);
  let hit = false;
  const walk = (n) => {
    if (hit) return;
    if (ts.isPropertyAccessExpression(n) && n.name.text === 'toString' && ((ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'prototype' && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'Function')
      || (ts.isCallExpression(n.parent) && n.parent.expression === n && (ts.isFunctionExpression(n.expression) || ts.isArrowFunction(n.expression) || (ts.isIdentifier(n.expression) && fns.has(n.expression.text)))))) { hit = true; return; }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return hit;
}
// the comments the unit's own text holds: those of the head that the head without that text lacks (a multiset difference)
export function ownComments(headSource, revertedSource) {
  const left = new Map(); for (const c of commentsOf(revertedSource)) left.set(c, (left.get(c) ?? 0) + 1);
  const out = []; for (const c of commentsOf(headSource)) { const n = left.get(c) ?? 0; if (n) left.set(c, n - 1); else out.push(c); }
  return out;
}
// a comment of the unit's own text that a tool of the build or test chain reads, or a file that reads a function's source
export function toolRead(comments, sf) {
  if (broken('new-types-comments') || !comments.length) return null;
  for (const c of comments) for (const [kind, rx] of TOOL_READ_COMMENTS) { const m = rx.exec(c); if (m) return `its text holds ${kind} (${m[0]}), which a tool of the build or test chain reads`; }
  if (sf && readsFunctionSource(sf)) return "the file's code reads a function's own source text, where its comments are part of what it reads";
  return null;
}
const normalEmit = (text) => text.replace(/^#!.*$/gm, '').replace(/\/\*![\s\S]*?\*\//g, '').split('\n').filter((l) => l.trim()).join('\n');
const metadataFree = (text) => text.split('\n').filter((l) => !/__metadata\("design:/.test(l)).join('\n');
export function ownTextDiffers(headText, revertedText, comments, sf, options) {
  if (broken('new-types-comments')) return null;
  const h = normalEmit(headText), r = normalEmit(revertedText);
  if (h === r) {
    const bang = /^#!.*$/m.exec(headText);
    if (bang && !/^#!/m.test(revertedText)) return { why: `its text holds the file's shebang (${bang[0].slice(0, 60)}), which the shell reads to run the file` };
    const tool = toolRead(comments, sf);
    return tool ? { why: tool } : { comments: true };
  }
  if (options?.emitDecoratorMetadata && /__metadata\("design:/.test(headText + revertedText) && metadataFree(h) === metadataFree(r)) return { why: 'its type annotations reach the emit as design:type metadata (emitDecoratorMetadata)' };
  return null;
}

// the hash of a file's emit in a program, computed once per program
const emitHashes = new WeakMap();
function emitHash(program, abs) {
  if (!emitHashes.has(program)) emitHashes.set(program, new Map());
  const m = emitHashes.get(program);
  if (!m.has(abs)) { const sf = program.getSourceFile(abs); m.set(abs, sf && !sf.isDeclarationFile ? hash(emitted(program, sf).text) : null); }
  return m.get(abs);
}

// each source file of the program -> the files that import it (by the program's own resolution)
function importers(program) {
  const options = program.getCompilerOptions(), cache = ts.createModuleResolutionCache(program.getCurrentDirectory(), (x) => x, options);
  const by = new Map();
  for (const sf of program.getSourceFiles()) {
    if (program.isSourceFileFromExternalLibrary(sf)) continue;
    const info = ts.preProcessFile(sf.text, true, true);
    for (const spec of [...info.importedFiles, ...info.referencedFiles.map((r) => ({ ...r, reference: true }))]) {
      const target = spec.reference ? path.resolve(path.dirname(sf.fileName), spec.fileName)
        : ts.resolveModuleName(spec.fileName, sf.fileName, options, ts.sys, cache).resolvedModule?.resolvedFileName;
      if (!target) continue;
      const key = path.resolve(target);
      if (!by.has(key)) by.set(key, new Set());
      by.get(key).add(path.resolve(sf.fileName));
    }
  }
  return by;
}

// changes: [{ rel, parent: text|null, head: text|null, units?: [name], reverts?: { name: text } }] under `root` (the head's
// tree: the checkout or its snapshot). A file whose emit differs is read unit by unit for the units named: the head with
// that one unit's text put back to the parent's (every other file as the head has it) emits byte-equal in every file of
// the reach exactly when the unit's own change is erased by the compiler: out.get(rel).units[name] = { equal, differs }.
// `reverts` (lane hs-edits-outside): a unit no declaration names (the module, types and deferred units) has no node to put
// back; its head text with its own hunks put back is given whole (ci/ledger.mjs ownHunksText) and read the same way.
// The unit's head texts, each with that unit's own change put back: a named unit's node by its parent node, a `reverts` text as given
function unitTexts(c) {
  const out = [];
  if (c.units?.length) {
    const ps = ts.createSourceFile(c.abs, c.parent, ts.ScriptTarget.Latest, true), hs = ts.createSourceFile(c.abs, c.head, ts.ScriptTarget.Latest, true);
    const pu = topLevelFunctions(ps), hu = topLevelFunctions(hs);
    for (const name of c.units) {
      if (typeof c.reverts?.[name] === 'string') continue; // a text given for the unit is its own change (its node and the hunks routed to it)
      const a = pu.get(name), b = hu.get(name);
      if (!a || !b || a.enclosingUnit || b.enclosingUnit) continue; // a nested unit is its enclosing unit's; a unit one side lacks has no parent text
      out.push([name, c.head.slice(0, b.node.getStart(hs)) + c.parent.slice(a.node.getStart(ps), a.node.getEnd()) + c.head.slice(b.node.getEnd())]);
    }
  }
  for (const [name, text] of Object.entries(c.reverts ?? {})) if (typeof text === 'string') out.push([name, text]);
  return out.filter(([, text]) => text !== c.head);
}
export function typedReading({ root, changes, project = true, wanted = null, over = null }) {
  const out = new Map();
  let gone = false; // once the share is spent it stays spent: the clock is read until then
  const spent = () => gone || (gone = !!over && !broken('typed-share') && !!over());
  const started = performance.now();
  const groups = new Map(); // tsconfig ('' for none) -> changes
  for (const c of changes) {
    const abs = path.resolve(root, c.rel) + (c.emittedExt ?? ''); // (lane hs-components) a component is read as the module its compiler emitted
    const cfg = project === false ? '' : typeof project === 'string' ? projectConfigOf(abs, project) : (projectConfigOf(abs) ?? '');
    if (!groups.has(cfg)) groups.set(cfg, []);
    groups.get(cfg).push({ ...c, abs });
  }
  for (const [cfg, list] of groups) {
    // `wanted` (lane w9ca): the files whose reading a row of the run reads (pr.mjs: a file holding a selected unit); the
    // others are not decided, while every change's text still serves both sides' programs, so a decided file's reading
    // is the one the whole reading gives it. A group with no wanted file makes no program. LEAN_BREAK=w9ca-typed-wanted
    // decides every change (tests/w9ca-reading-store.mjs)
    const decide = wanted && !broken('w9ca-typed-wanted') ? list.filter((c) => wanted.has(c.rel)) : list;
    if (!decide.length) continue;
    const fail = (reason, into = out) => { for (const c of decide) into.set(c.rel, { equal: false, reason, project: cfg ? path.relative(root, cfg) : null }); };
    const cutRow = () => ({ equal: false, reason: TYPED_SPENT, spent: true, project: cfg ? path.relative(root, cfg).split(path.sep).join('/') : null });
    if (spent()) { for (const c of decide) out.set(c.rel, cutRow()); continue; }
    let cut = false; // a file or a unit of this group was left unread: the reading is not the whole one, and is not stored
    let options, roots;
    try {
      const parsed = cfg && fs.existsSync(cfg) ? parseProjectConfig(cfg) : null;
      if (parsed) { options = { ...parsed.options, configFilePath: cfg }; roots = parsed.fileNames.filter((f) => !TEMPORARY.test(f)); }
      else { options = { ...COMPILER_OPTIONS, ...projectless(list[0].abs) }; roots = []; }
      if (options.outFile || options.out) { fail('the project emits one bundle (outFile): no file-by-file emit to compare'); continue; }
      options = emitOptions(options);
      for (const c of list) if (!roots.some((r) => path.resolve(r) === c.abs)) roots.push(c.abs);
    } catch (e) { fail(`emit failed: ${String(e.message).slice(0, 200)}`); continue; }
    // the group's reading: the decided files' entries into `got`
    const readGroup = (got) => {
      const texts = { parent: new Map(list.map((c) => [c.abs, c.parent])), head: new Map(list.map((c) => [c.abs, c.head])) };
      // (lane w9k) a change the full reading cannot call erased is decided before its programs are made: the files it
      // reads always include the changed file itself, so when that file's own emit differs (and, for each unit named,
      // the head with that unit's parent text put back still emits the file differently) the answer is already no
      const pending = broken('typed-own-first') ? decide : ownFirst({ options, roots, list, decide, texts, root, cfg, out: got, spent });
      if (!pending.length) return;
      if (spent()) { for (const c of pending) got.set(c.rel, cutRow()); cut = true; return; }
      memAt('group', { cfg, roots: roots.length, pending: pending.length });
      const head = sideReader(options, roots, texts.head, sideProgram(options, roots, texts.head, undefined));
      const parent = sideReader(options, roots, texts.parent, sideProgram(options, roots, texts.parent, head.program));
      memAt('programs', { files: head.program.getSourceFiles().length });
      head.program.getTypeChecker(); parent.program.getTypeChecker(); // binds every file: a CommonJS file is known as a module only once bound
      memAt('bound');
      const sources = (p) => p.getSourceFiles().filter((sf) => !sf.isDeclarationFile && !p.isSourceFileFromExternalLibrary(sf) && !TEMPORARY.test(sf.fileName));
      const all = new Set([...sources(head.program), ...sources(parent.program)].map((sf) => path.resolve(sf.fileName)));
      const by = [importers(head.program), importers(parent.program)];
      const memo = new Map();
      const emitOf = (abs) => {
        if (!memo.has(abs)) {
          const a = parent.sourceFile(abs), b = head.sourceFile(abs);
          const pa = a && !a.isDeclarationFile ? parent.emit(a) : null, pb = b && !b.isDeclarationFile ? head.emit(b) : null;
          memo.set(abs, { equal: (pa?.text ?? null) === (pb?.text ?? null), parent: pa ? hash(pa.text) : null, head: pb ? hash(pb.text) : null });
          head.know(abs, memo.get(abs).head);
        }
        return memo.get(abs);
      };
      const named = []; // each file's named units, read after every file's own-text units
      const ordered = smallestReachFirst(pending, (c) => reachSizeOf(c, parent, head, by, all)); // (lane r3-outside) smallest reach first
      memAt('order', { files: ordered.map((c) => c.rel) });
      for (const c of ordered) {
        if (spent()) { got.set(c.rel, cutRow()); cut = true; continue; }
        if ((c.parent === null || c.head === null) && !addedReverts(c)) { got.set(c.rel, { equal: false, reason: c.parent === null ? 'added file: no parent emit' : 'deleted file: no head emit' }); continue; }
        // the files whose emit this file's change can reach
        const sides = [parent.sourceFile(c.abs), head.sourceFile(c.abs)];
        let reach;
        if (broken('w1f-closure')) reach = new Set([c.abs]);
        else if ((c.parent === null ? sides.slice(1) : sides).some((sf) => !sf || declaresGlobals(sf))) reach = new Set(all); // an added file: its head side alone
        else if (!broken('typed-reach-by-name') && (reach = byNameReach(c, parent, head, by))) { /* (lane r3-outside, typed-reach-by-name) the files that read a changed name */ }
        else {
          reach = new Set([c.abs]);
          const queue = [c.abs];
          expandReach(queue, by, reach); // (lane r3-outside, typed-reach-both-sides) each file through every side's importers
          // a changed file another change imports is read with it: its own row reads its own closure
        }
        const files = [...reach].filter((f) => all.has(f) || f === c.abs);
        if (files.length > TYPED_FILE_CAP) { got.set(c.rel, { equal: false, reason: `the files its emit can reach (${files.length}) exceed the cap (${TYPED_FILE_CAP})` }); continue; }
        const own = emitOf(c.abs);
        if (own.parent === null && own.head === null) { got.set(c.rel, { equal: false, reason: 'no emit of the file on either side (not in the program)' }); continue; } // two missing emits are no equal emit
        // an added file's own emit has no parent's to equal: the file is never `equal`, its pseudo-units are read below
        const differs = broken('w1f-emit') || c.parent === null ? [c.abs] : files.filter((f) => !emitOf(f).equal);
        got.set(c.rel, {
          equal: !differs.length, emitted: { parent: own.parent, head: own.head }, files: files.length, ...(c.parent === null ? { added: true } : {}),
          differs: differs.map((f) => path.relative(root, f).split(path.sep).join('/')),
          // a file no change touched whose emit differs: its behaviour changed through this change's types (a const enum inlined, decorator metadata)
          unchangedDiffers: differs.filter((f) => !list.some((x) => x.abs === f) && !changes.some((x) => path.resolve(root, x.rel) === f)).map((f) => path.relative(root, f).split(path.sep).join('/')),
          errors: { parent: parent.diagnostics(sides[0]), head: head.diagnostics(sides[1]) },
          project: cfg ? path.relative(root, cfg).split(path.sep).join('/') : null,
          options: { module: options.module ?? null, target: options.target ?? null, emitDecoratorMetadata: !!options.emitDecoratorMetadata, isolatedModules: !!options.isolatedModules, verbatimModuleSyntax: !!options.verbatimModuleSyntax },
          ...(breakList().some((b) => b.startsWith('w1f-')) ? { broken: breakList().filter((b) => b.startsWith('w1f-')).join(',') } : {}),
        });
        memAt('file', { rel: c.rel, files: files.length, emitted: memo.size, ...(process.env.LEAN_MEM_TRACE ? { read: files.map((f) => path.relative(root, f).split(path.sep).join('/')) } : {}) }); // (lane r3-outside) the files read, for the reach's proof
        if (differs.length && (c.units?.length || c.reverts) && !broken('w1f-emit')) {
          const units = {};
          // (the lead, design/typed-share.md) the reading goes first to what only it can decide: a unit given by its own text
          // (`reverts`: the module, types and deferred units, an added file's types) has no lane; a named unit has lanes A
          // and B. Every file's own-text units are read before any file's named units, so a share that ends takes the named
          // ones. Before, a file's named units came first and 39 own-text units of three pull requests were left unread
          // (lead-loop38-6c48b2ac8a-w9g46). LEAN_BREAK=typed-own-units-first: a file's units in one go, named first, as before
          const readUnits = (list) => { for (const [name, text] of list) {
            if (spent()) { cut = true; got.get(c.rel).unitsCut = true; break; } // the units left are not read: none of them is called erased
            const unitTexts = new Map([...texts.head, [c.abs, text]]);
            const reverted = sideReader(options, roots, unitTexts, sideProgram(options, roots, unitTexts, head.program));
            // one differing file answers the unit (its change is not erased): the unit's own file is read first, where a
            // change to what runs shows, and the reading stops there; an erased unit still reads every file of the reach.
            // LEAN_BREAK=w9f-typed-first reads the whole reach of every unit (tests/typed-reuse-gate.mjs)
            const whole = broken('w9f-typed-first');
            const order = whole ? files : [c.abs, ...files.filter((f) => f !== c.abs)];
            const unitDiffers = [];
            for (const f of order) if (reverted.hash(f) !== head.hash(f)) { unitDiffers.push(f); if (!whole) break; }
            memAt('unit', { rel: c.rel, name, read: order.indexOf(unitDiffers[0] ?? order.at(-1)) + 1 });
            let read = null, tool = null; // (lane r3-outside) an added file's types unit: what its own text does, by form (ownTextDiffers, toolRead)
            if (c.parent === null && name === '(types)' && !broken('new-types-comments')) {
              const hs = head.sourceFile(c.abs), rs = reverted.sourceFile(c.abs), mine = ownComments(c.head ?? '', text);
              if (unitDiffers[0] === c.abs) {
                read = hs && rs ? ownTextDiffers(head.emit(hs).text, reverted.emit(rs).text, mine, hs, options) : null;
                if (read?.comments) { unitDiffers.length = 0; for (const f of files) if (f !== c.abs && reverted.hash(f) !== head.hash(f)) unitDiffers.push(f); if (unitDiffers.length) read = null; }
              } else if (!unitDiffers.length) tool = toolRead(mine, hs); // the emit drops comments: one a tool reads is no erased text
            }
            units[name] = tool ? { equal: false, differs: [], toolRead: tool }
              : { equal: !unitDiffers.length, differs: unitDiffers.map((f) => path.relative(root, f).split(path.sep).join('/')), ...(!whole && unitDiffers.length ? { first: true } : {}), ...(read?.comments && !unitDiffers.length ? { comments: true } : {}), ...(read?.why ? { why: read.why } : {}) };
          } };
          got.get(c.rel).units = units;
          const all = unitTexts(c), own = (name) => typeof c.reverts?.[name] === 'string';
          if (broken('typed-own-units-first')) readUnits(all);
          else { readUnits(all.filter(([name]) => own(name))); named.push(() => readUnits(all.filter(([name]) => !own(name)))); }
        }
      }
      // the files are read: the parent has no reader left, the head's checker none (the units read its hashes and trees)
      parent.release(); head.renew();
      for (const read of named) read();
      memAt('group-end');
    };
    // the group's reading, read back from the reading store when one holds (reading-store.mjs, LEAN_READING_STORE): keyed
    // by the project's options and files, every change's texts and units and the files decided; the files the programs
    // read beyond these are its trace
    const key = { cfg, options, roots: [...roots].map((r) => path.resolve(r)).sort(), decide: decide.map((c) => c.rel), ...(broken('new-types-comments') ? {} : { newTypesComments: 1 }), // (lane r3-outside) a reading stored before ownTextDiffers is not this one
      changes: list.map((c) => ({ rel: c.rel, parent: c.parent === null ? null : hash(c.parent), head: c.head === null ? null : hash(c.head), units: c.units ?? null,
        ...(c.reverts ? { reverts: Object.fromEntries(Object.entries(c.reverts).map(([k, t]) => [k, typeof t === 'string' ? hash(t) : null])) } : {}) })) };
    let read, partial = null;
    try {
      read = storedReading('typed', key, { root }, () => {
        const got = new Map();
        try { readGroup(got); } catch (e) { fail(`emit failed: ${String(e.message).slice(0, 200)}`, got); }
        if (cut) { partial = got; throw CUT; } // a build that throws stores nothing (reading-store.mjs): a later run with time left reads the whole
        return got;
      });
    } catch (e) { if (e !== CUT) throw e; read = partial; }
    for (const [rel, v] of read) out.set(rel, v);
  }
  for (const v of out.values()) v.ms = Math.round(performance.now() - started);
  return out;
}

// (lane hs-new-code, design/hs-new-code.md) an added file handed with its pseudo-units' own texts (pr.mjs: the types unit's
// text taken out) is read as a changed file's pseudo-units are: the head with that text against the head, over every file
// that imports it. LEAN_BREAK=hs-new-types: an added file is 'added file: no parent emit', as before
const CUT = new Error('the typed reading was cut at its share');
const addedReverts = (c) => c.parent === null && c.head !== null && !!c.reverts && !broken('hs-new-types');

// (lane w9k) the changes decided on their own file's emit, before the full reading's programs: each side one program over
// the changed files and the project's own declaration files (their imports resolved as the project resolves them, so
// an import's elision and a const enum's value read as in the full program), the changed file's own emit compared. A
// change is decided `equal: false` when its file's emit differs and every unit named emits the file differently with
// its parent text put back (no unit's change can be the erased one); an added or a deleted file as the full reading
// decides it. The rest are returned for the full reading. Decided rows say `files: 1` and `own: true`: no other file
// was read, so `differs` names the file alone. LEAN_BREAK=typed-own-first: every change takes the full reading
function ownFirst({ options, roots, list, decide = list, texts, root, cfg, out, spent = () => false }) {
  const rel = (f) => path.relative(root, f).split(path.sep).join('/');
  const small = [...list.map((c) => c.abs), ...roots.filter((r) => /\.d\.[mc]?ts$/.test(r))];
  let head, parent;
  try { head = sideProgram(options, small, texts.head, undefined); parent = sideProgram(options, small, texts.parent, head); } catch { return decide; }
  const ownEmit = (p, abs) => { const sf = p.getSourceFile(abs); return sf && !sf.isDeclarationFile ? emitted(p, sf).text : null; };
  const pending = [];
  for (const c of decide) {
    if (spent()) { pending.push(c); continue; } // the full reading marks it not read
    if (addedReverts(c)) { pending.push(c); continue; } // (lane hs-new-code) an added file's own text is read by the full reading
    if (c.parent === null || c.head === null) { out.set(c.rel, { equal: false, reason: c.parent === null ? 'added file: no parent emit' : 'deleted file: no head emit' }); continue; }
    const pe = ownEmit(parent, c.abs), he = ownEmit(head, c.abs);
    if (pe === null || he === null || pe === he) { pending.push(c); continue; }
    const units = {};
    let open = false;
    for (const [name, text] of unitTexts(c)) { // as the full reading: a nested unit is its enclosing unit's
      if (spent()) { open = true; break; }
      const reverted = sideProgram(options, small, new Map([...texts.head, [c.abs, text]]), head);
      if (ownEmit(reverted, c.abs) === he) { open = true; break; } // this unit's change may be the erased one: the full reading decides
      units[name] = { equal: false, differs: [rel(c.abs)] };
    }
    if (open) { pending.push(c); continue; }
    const diag = (p) => { const sf = p.getSourceFile(c.abs); return sf ? [...p.getSyntacticDiagnostics(sf), ...p.getSemanticDiagnostics(sf)].filter((d) => d.category === ts.DiagnosticCategory.Error).length : 0; };
    out.set(c.rel, { equal: false, emitted: { parent: hash(pe), head: hash(he) }, files: 1, own: true, differs: [rel(c.abs)], unchangedDiffers: [],
      errors: { parent: diag(parent), head: diag(head) }, project: cfg ? path.relative(root, cfg).split(path.sep).join('/') : null,
      options: { module: options.module ?? null, target: options.target ?? null, emitDecoratorMetadata: !!options.emitDecoratorMetadata, isolatedModules: !!options.isolatedModules, verbatimModuleSyntax: !!options.verbatimModuleSyntax },
      ...(c.units?.length || c.reverts ? { units } : {}) });
  }
  return pending;
}

// (lane r3-outside, design/typed-reach-both-sides.md) the importer closure of the queued files: each file taken off the
// queue once and expanded through every side's importer map (`by`: the head's, the parent's). The loop before shifted a
// new file for each map, so one file was expanded through the head's importers only and the next through the parent's
// only: an importer that exists on one version alone (a file the pull request adds that reads the change) could be left
// out of the reach, and a unit called erased while a file that reads it was never compiled.
// LEAN_BREAK=typed-reach-both-sides: the loop before
function expandReach(queue, by, reach) {
  if (broken('typed-reach-both-sides')) { while (queue.length) for (const g of by) for (const imp of g.get(queue.shift()) ?? []) if (!reach.has(imp)) { reach.add(imp); queue.push(imp); } return reach; }
  while (queue.length) { const f = queue.shift(); for (const g of by) for (const imp of g.get(f) ?? []) if (!reach.has(imp)) { reach.add(imp); queue.push(imp); } }
  return reach;
}

// (lane r3-outside, design/typed-reach-by-name.md) the reach of a changed file read by name: the changed file and every
// file that reads a changed name of it, through any chain of imports and re-exports, on either version. Another file's
// emit reads a module's types only through a name it imports from that module (a const enum's value inlined, an import
// kept or elided by what the name is, decorator metadata naming a type's runtime constructor), and a name's type is
// built from the names its declaration's text holds. So a name is changed when the text of what declares it differs
// (a declaration, an import binding, an export-list entry), and, in any file, when a top-level declaration's text holds
// a changed name (a type alias over a changed class, an interface whose member is typed with it): the changed names
// pass from file to file, and a file is read when it binds one. A decorated parameter typed through an alias of a
// changed class therefore stays in: the alias's name is changed in its own file, and the decorated file imports it.
// A file that takes a module whole is read and passes every name on: a namespace import, `import x = require`,
// `export *`, `export * as`, a side-effect import (read, binding nothing), and any import the declarations above do not
// show (`import()`, `typeof import()`, require, a reference: the file is read and every name it exports is changed).
// The whole importer closure is kept (null: expandReach) when the names cannot be told: a JavaScript or CommonJS
// changed file, an `export =` on a side, a changed `export *` list, or a changed name whose symbol also has a
// declaration in another file (a module augmentation, a merge). A changed file that declares globals is read whole
// before this (declaresGlobals). Each file is expanded through every side's importers (typed-reach-both-sides).
// A const enum is covered by name: a use names the enum through an import or a re-export chain. Import elision (a name
// that turns from a value into a type) is covered: the file that imports the name binds it.
// LEAN_BREAK=typed-reach-by-name: the whole importer closure, as before (tests/typed-reach-by-name.mjs)
const EVERY = '*'; // every name a module exports
const JS_FILE = /\.[cm]?jsx?$/i;
const moduleModels = new WeakMap();
// what a side's file declares, binds and exports, by top-level statement
function moduleModel(sf) {
  if (moduleModels.has(sf)) return moduleModels.get(sf);
  const m = { keys: new Map(), stmts: [], exported: new Map(), imports: [], reexports: [], exportEquals: false, stars: [], named: [], dynamic: [] };
  // `import('x')` and `typeof import('x')` anywhere in the file: an `import()` whose value is discarded (an expression
  // statement, under `await` or `void`) binds nothing, as a side-effect import; any other takes the module whole
  const dyn = (n) => {
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0])) {
      let up = n.parent; while (up && (ts.isAwaitExpression(up) || ts.isParenthesizedExpression(up) || ts.isVoidExpression(up))) up = up.parent;
      m.dynamic.push({ spec: n.arguments[0].text, discarded: !!up && ts.isExpressionStatement(up) });
    } else if (ts.isImportTypeNode(n) && ts.isLiteralTypeNode(n.argument) && ts.isStringLiteral(n.argument.literal)) m.dynamic.push({ spec: n.argument.literal.text, discarded: false });
    ts.forEachChild(n, dyn);
  };
  if (!broken('typed-reach-dynamic')) dyn(sf);
  const key = (k, text) => m.keys.set(k, (m.keys.has(k) ? m.keys.get(k) + '\n' : '') + text);
  const idsOf = (n) => { const out = new Set(); const w = (x) => { if (ts.isIdentifier(x)) out.add(x.text); ts.forEachChild(x, w); }; w(n); return out; };
  const bind = (n, out) => { if (!n) return; if (ts.isIdentifier(n)) out.push(n.text); else if (ts.isObjectBindingPattern(n) || ts.isArrayBindingPattern(n)) for (const e of n.elements) if (!ts.isOmittedExpression(e)) bind(e.name, out); };
  for (const st of sf.statements) {
    const text = st.getText(sf);
    if (ts.isImportDeclaration(st)) {
      const spec = ts.isStringLiteral(st.moduleSpecifier) ? st.moduleSpecifier.text : null; if (spec === null) continue;
      const cl = st.importClause, t = cl?.isTypeOnly ? 'type ' : '';
      if (!cl) { m.imports.push({ spec, kind: 'side' }); continue; }
      if (cl.name) { m.imports.push({ spec, kind: 'named', local: cl.name.text, imported: 'default' }); key(cl.name.text, `import ${t}default from ${spec}`); }
      const nb = cl.namedBindings;
      if (nb && ts.isNamespaceImport(nb)) { m.imports.push({ spec, kind: 'whole', local: nb.name.text }); key(nb.name.text, `import ${t}* from ${spec}`); }
      if (nb && ts.isNamedImports(nb)) for (const e of nb.elements) { const imported = (e.propertyName ?? e.name).text; m.imports.push({ spec, kind: 'named', local: e.name.text, imported }); key(e.name.text, `import ${t}${e.isTypeOnly ? 'type ' : ''}${imported} from ${spec}`); }
      continue;
    }
    if (ts.isImportEqualsDeclaration(st)) {
      const r = st.moduleReference;
      if (ts.isExternalModuleReference(r) && ts.isStringLiteral(r.expression)) m.imports.push({ spec: r.expression.text, kind: 'whole', local: st.name.text });
      else m.stmts.push({ names: [st.name.text], ids: idsOf(r), carries: true }); // `import x = N.y`: an alias of a name of the file's scope
      key(st.name.text, text); continue;
    }
    if (ts.isExportDeclaration(st)) {
      const spec = st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier) ? st.moduleSpecifier.text : null, t = st.isTypeOnly ? 'type ' : '';
      if (!st.exportClause) { if (spec !== null) { m.reexports.push({ spec, kind: 'star' }); m.stars.push(spec); } continue; }
      if (ts.isNamespaceExport(st.exportClause)) { const ex = st.exportClause.name.text; if (spec !== null) m.reexports.push({ spec, kind: 'whole', exported: ex }); key('export ' + ex, `${t}* from ${spec}`); continue; }
      for (const e of st.exportClause.elements) {
        const ex = e.name.text, local = (e.propertyName ?? e.name).text;
        if (spec !== null) { m.reexports.push({ spec, kind: 'named', exported: ex, imported: local }); key('export ' + ex, `${t}${local} from ${spec}`); }
        else { m.exported.set(ex, local); key('export ' + ex, `${t}${e.isTypeOnly ? 'type ' : ''}${local}`); }
      }
      continue;
    }
    if (ts.isExportAssignment(st)) {
      if (st.isExportEquals) { m.exportEquals = true; m.stmts.push({ names: ['export='], ids: idsOf(st.expression), carries: true }); key('export=', text); }
      else { m.stmts.push({ names: ['default'], ids: idsOf(st.expression), carries: true }); m.exported.set('default', 'default'); key('default', text); }
      continue;
    }
    const names = [];
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) bind(d.name, names);
    else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st) || ts.isEnumDeclaration(st) || ts.isModuleDeclaration(st)) && st.name && ts.isIdentifier(st.name)) { names.push(st.name.text); m.named.push(st); }
    const mods = ts.canHaveModifiers(st) ? ts.getModifiers(st) ?? [] : [];
    const exp = mods.some((x) => x.kind === ts.SyntaxKind.ExportKeyword), dflt = mods.some((x) => x.kind === ts.SyntaxKind.DefaultKeyword);
    if (dflt) { names.push('default'); m.exported.set('default', 'default'); }
    if (exp && !dflt) for (const n of names) m.exported.set(n, n);
    if (!names.length) continue; // a statement that declares no name (an expression, a `declare module` augmentation of another module) types no name another file imports
    const typeText = broken('typed-reach-surface') ? [st] : surfaceOf(st);
    // what passes a changed name on to another file's emit: an enum (its members' values, inlined when const), a re-export
    // (above); a class, a function, an interface, a type alias or a variable keeps its kind whatever its type holds, and
    // what looks inside a type (decorator metadata through an alias) is read by metadataHits
    m.stmts.push({ names, ids: new Set(typeText.flatMap((n) => [...idsOf(n)])), carries: ts.isEnumDeclaration(st) || broken('typed-reach-carry') });
    for (const n of names) key(n, typeText.map((n) => n.getText(sf)).join('\u0000'));
  }
  moduleModels.set(sf, m);
  return m;
}
// the parts of a declaration its type is built from, which is all another file's emit reads of it: an interface, a type
// alias, an enum or a namespace whole; a function's or a member's signature (modifiers, type parameters, parameters
// with their defaults, the annotation), and its body or initializer only where no annotation gives the type (the type
// is then inferred from it); a class's heritage and each member's; a variable's annotation, else its initializer. A
// decorator, a body under an annotation, a constructor's body type nothing another file reads.
// LEAN_BREAK=typed-reach-surface: the whole statement's text
function surfaceOf(st) {
  const mods = (n) => (ts.canHaveModifiers(n) ? (ts.getModifiers(n) ?? []) : []);
  const sig = (n, bodyToo) => [...mods(n), ...(n.name ? [n.name] : []), ...(n.questionToken ? [n.questionToken] : []), ...(n.asteriskToken ? [n.asteriskToken] : []), ...(n.typeParameters ?? []), ...(n.parameters ?? []), ...(n.type ? [n.type] : bodyToo && n.body ? [n.body] : [])];
  if (ts.isFunctionDeclaration(st)) return sig(st, true);
  if (ts.isClassDeclaration(st)) {
    const out = [...mods(st), ...(st.typeParameters ?? []), ...(st.heritageClauses ?? [])];
    for (const m of st.members) {
      if (ts.isConstructorDeclaration(m)) out.push(...mods(m), ...m.parameters);
      else if (ts.isPropertyDeclaration(m)) out.push(...mods(m), m.name, ...(m.questionToken ? [m.questionToken] : []), ...(m.exclamationToken ? [m.exclamationToken] : []), ...(m.type ? [m.type] : m.initializer ? [m.initializer] : []));
      else if (ts.isMethodDeclaration(m) || ts.isGetAccessor(m) || ts.isSetAccessor(m)) out.push(...sig(m, !ts.isSetAccessor(m)));
      else if (ts.isClassStaticBlockDeclaration(m)) continue;
      else out.push(m); // an index signature, a semicolon
    }
    return out;
  }
  if (ts.isVariableStatement(st)) {
    const out = [...mods(st)];
    for (const d of st.declarationList.declarations) out.push(d.name, ...(d.exclamationToken ? [d.exclamationToken] : []), ...(d.type ? [d.type] : d.initializer ? [d.initializer] : []));
    return out.length ? [st.declarationList.getFirstToken() ?? st, ...out] : [st]; // `const` or `let`: a literal's type
  }
  return [st];
}
// the names a file's text exports changed, given the local names changed in it: each top-level declaration whose text
// holds a changed name changes the names it declares, until nothing more changes
function exportedChanged(m, locals, exports) {
  const L = new Set(locals);
  for (let grew = true; grew;) { grew = false; for (const s of m.stmts) if (s.carries && s.names.some((n) => !L.has(n)) && [...s.ids].some((i) => L.has(i))) { for (const n of s.names) L.add(n); grew = true; } }
  if (L.has('export=')) return EVERY;
  const E = new Set(exports);
  for (const [ex, local] of m.exported) if (L.has(local)) E.add(ex);
  return E;
}
const resolvers = new WeakMap();
function resolverOf(program) {
  if (!resolvers.has(program)) {
    const options = program.getCompilerOptions(), cache = ts.createModuleResolutionCache(program.getCurrentDirectory(), (x) => x, options), memo = new Map();
    resolvers.set(program, (spec, from) => { const k = from + '\0' + spec; if (!memo.has(k)) { const t = ts.resolveModuleName(spec, from, options, ts.sys, cache).resolvedModule?.resolvedFileName; memo.set(k, t ? path.resolve(t) : null); } return memo.get(k); });
  }
  return resolvers.get(program);
}
// how many of a file's imports (preProcessFile's, as importers() reads them) resolve to the target
function importCount(program, sf, target) {
  const resolve = resolverOf(program), info = ts.preProcessFile(sf.text, true, true);
  let n = 0;
  for (const s of info.importedFiles) if (resolve(s.fileName, sf.fileName) === target) n++;
  for (const r of info.referencedFiles) if (path.resolve(path.dirname(sf.fileName), r.fileName) === target) n++;
  return n;
}
// what an importer reads of a target whose changed exported names are E: { read, exports } (exports: the names it then exports changed)
function readsOf(program, sf, target, E) {
  const m = moduleModel(sf), resolve = resolverOf(program), every = E === EVERY, any = every || E.size > 0;
  const has = (n) => every || E.has(n);
  if (JS_FILE.test(sf.fileName) || sf.commonJsModuleIndicator) return { read: true, exports: EVERY }; // a JavaScript or CommonJS importer: its exports are not read by name
  const locals = new Set(), exports = new Set(); let read = false, statics = 0, all = false;
  for (const i of m.imports) {
    if (resolve(i.spec, sf.fileName) !== target) continue;
    statics++;
    if (i.kind === 'side' || i.kind === 'whole') read = true;
    if (i.kind === 'whole' && any) locals.add(i.local);
    if (i.kind === 'named' && has(i.imported)) { read = true; locals.add(i.local); }
  }
  for (const r of m.reexports) {
    if (resolve(r.spec, sf.fileName) !== target) continue;
    statics++;
    if (r.kind === 'star') { read = true; if (every) all = true; else for (const n of E) if (n !== 'default') exports.add(n); }
    if (r.kind === 'whole') { read = true; if (any) exports.add(r.exported); }
    if (r.kind === 'named' && has(r.imported)) { read = true; exports.add(r.exported); }
  }
  for (const d of m.dynamic) {
    if (resolve(d.spec, sf.fileName) !== target) continue;
    statics++;
    read = true; // the module's value or type is used where it is loaded: the file is read; a type built from it is read by metadataHits
    if (!d.discarded && broken('typed-reach-dynamic')) return { read: true, exports: EVERY };
  }
  if (importCount(program, sf, target) > statics) return { read: true, exports: EVERY }; // an import the declarations do not show (require, a reference)
  if (!read) return { read: false };
  return { read: true, exports: all ? EVERY : exportedChanged(m, locals, exports) };
}
const byNameMemo = new WeakMap(); // change -> its reach (the order and the loop read it once)
function byNameReach(c, parent, head, by) {
  if (!byNameMemo.has(c)) byNameMemo.set(c, byNameWalk(c, parent, head, by));
  return byNameMemo.get(c);
}
function byNameWalk(c, parent, head, by) {
  const sfs = [parent.sourceFile(c.abs), head.sourceFile(c.abs)].filter(Boolean);
  if (JS_FILE.test(c.abs) || sfs.some((sf) => sf.commonJsModuleIndicator)) return null;
  const models = sfs.map(moduleModel);
  if (models.some((m) => m.exportEquals)) return null;
  if (models.length === 2 && models[0].stars.slice().sort().join('\n') !== models[1].stars.slice().sort().join('\n')) return null;
  // the changed file's own changed names: between the versions, and between the head and each unit's text put back
  const texts = []; if (c.parent !== null && c.head !== null) texts.push(c.parent);
  for (const t of c.parent === null ? Object.values(c.reverts ?? {}).filter((x) => typeof x === 'string') : unitTexts(c).map(([, x]) => x)) texts.push(t);
  const hm = moduleModel(head.sourceFile(c.abs) ?? sfs[0]);
  const changed = new Set();
  for (const t of texts) {
    const om = moduleModel(ts.createSourceFile(c.abs, t, ts.ScriptTarget.Latest, true));
    if (om.exportEquals || om.stars.slice().sort().join('\n') !== hm.stars.slice().sort().join('\n')) return null;
    for (const k of new Set([...om.keys.keys(), ...hm.keys.keys()])) if (om.keys.get(k) !== hm.keys.get(k)) changed.add(k);
  }
  // a changed name whose symbol has a declaration in another file (a module augmentation, a merge): every importer
  for (const [side, sf] of [[parent, parent.sourceFile(c.abs)], [head, head.sourceFile(c.abs)]]) {
    if (!sf) continue;
    const checker = side.program.getTypeChecker();
    for (const st of moduleModel(sf).named) if (changed.has(st.name.text)) {
      const sym = checker.getSymbolAtLocation(st.name);
      if (sym?.declarations?.some((d) => path.resolve(d.getSourceFile().fileName) !== c.abs)) return null;
    }
  }
  const locals = [...changed].filter((k) => !k.startsWith('export ')), exports = [...changed].filter((k) => k.startsWith('export ')).map((k) => k.slice(7));
  const E0 = new Set(); for (const m of models) { const e = exportedChanged(m, locals, exports); if (e === EVERY) return null; for (const n of e) E0.add(n); }
  const names = new Map([[c.abs, E0]]), reach = new Set([c.abs]), queue = [c.abs];
  const sidesOf = [[head, by[0]], [parent, by[1]]];
  while (queue.length) {
    const t = queue.shift(), E = names.get(t);
    for (const [side, g] of sidesOf) for (const imp of g.get(t) ?? []) {
      const sf = side.sourceFile(imp); if (!sf) continue;
      const r = readsOf(side.program, sf, t, E);
      if (!r.read) continue;
      reach.add(imp);
      const was = names.get(imp);
      if (was === EVERY) continue;
      if (r.exports === EVERY) { names.set(imp, EVERY); queue.push(imp); continue; }
      const next = new Set(was ?? []); for (const n of r.exports) next.add(n);
      if (next.size > (was?.size ?? 0)) { names.set(imp, next); queue.push(imp); } // a file whose exports hold no changed name passes nothing on
    }
  }
  // decorator metadata: a file of the whole closure whose decorated annotation resolves to a changed name
  const whole = expandReach([c.abs], by, new Set([c.abs]));
  const changedAt = (file, name) => (file === c.abs && changed.has(name)) || (names.get(file) instanceof Set && names.get(file).has(name)) || names.get(file) === EVERY;
  if (!broken('typed-reach-metadata')) for (const side of [head, parent]) for (const f of metadataHits(side, whole, changedAt)) reach.add(f); // LEAN_BREAK=typed-reach-metadata: none (tests/typed-reach-by-name.mjs case 10)
  return reach;
}

// (lane r3-outside, typed-reach-by-name) the files of `files` with a decorated class, member or parameter whose type
// annotation resolves to a changed name (changedAt(file, name)): each type reference's name resolved by the checker
// (through import and re-export aliases), a type alias followed into its own type, and a node that looks inside a type
// (`typeof x`, `X['m']`, `keyof X`, a mapped, conditional or import type) followed through every name its declarations'
// types hold. A class or an interface named plainly is serialised by what it is (its constructor, or Object), whatever
// its members are. No emit and no type check: names are resolved, not types.
const decoratedTypes = new WeakMap(); // source file -> the type nodes of its decorated annotations
function annotationsOf(sf) {
  if (decoratedTypes.has(sf)) return decoratedTypes.get(sf);
  const out = [];
  const decorated = (n) => !!(ts.canHaveDecorators(n) && ts.getDecorators(n)?.length);
  const visit = (n) => {
    if (ts.isClassLike(n)) {
      const ctor = n.members.find(ts.isConstructorDeclaration);
      if (ctor && (decorated(n) || ctor.parameters.some(decorated))) for (const p of ctor.parameters) if (p.type) out.push(p.type);
      for (const m of n.members) {
        if (ts.isConstructorDeclaration(m) || !(decorated(m) || (m.parameters ?? []).some(decorated))) continue;
        if (m.type) out.push(m.type);
        for (const p of m.parameters ?? []) if (p.type) out.push(p.type);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  decoratedTypes.set(sf, out);
  return out;
}
const STRUCTURAL = new Set([ts.SyntaxKind.TypeQuery, ts.SyntaxKind.IndexedAccessType, ts.SyntaxKind.TypeOperator, ts.SyntaxKind.MappedType, ts.SyntaxKind.ConditionalType, ts.SyntaxKind.ImportType, ts.SyntaxKind.InferType]);
function metadataHits(side, files, changedAt) {
  const checker = side.program.getTypeChecker(), hits = [];
  const target = (sym) => { if (sym && sym.flags & ts.SymbolFlags.Alias) { try { return checker.getAliasedSymbol(sym); } catch { return sym; } } return sym; };
  const isChanged = (sym) => (sym?.declarations ?? []).some((d) => { const n = ts.getNameOfDeclaration(d); const name = d.kind === ts.SyntaxKind.ExportAssignment ? 'default' : n && ts.isIdentifier(n) ? n.text : sym.name; return changedAt(path.resolve(d.getSourceFile().fileName), name); });
  const aliasMemo = new Map(), deepMemo = new Map();
  const ofType = (node) => { // a type node: does what it serialises to read a changed name?
    if (!node) return false;
    if (STRUCTURAL.has(node.kind)) return deepNames(node);
    if (ts.isTypeReferenceNode(node) || ts.isExpressionWithTypeArguments(node)) {
      const nameNode = ts.isTypeReferenceNode(node) ? node.typeName : node.expression;
      const id = ts.isQualifiedName(nameNode) ? nameNode.right : ts.isPropertyAccessExpression(nameNode) ? nameNode.name : nameNode;
      const sym = target(checker.getSymbolAtLocation(id));
      if (isChanged(sym)) return true;
      if (sym && aliasOf(sym)) return true;
      return (node.typeArguments ?? []).some(ofType);
    }
    let hit = false; ts.forEachChild(node, (n) => { if (!hit && ofType(n)) hit = true; }); return hit;
  };
  const aliasOf = (sym) => { // a type alias: what its own type serialises to
    if (aliasMemo.has(sym)) return aliasMemo.get(sym);
    aliasMemo.set(sym, false);
    const v = (sym.declarations ?? []).some((d) => ts.isTypeAliasDeclaration(d) && ofType(d.type));
    aliasMemo.set(sym, v); return v;
  };
  const deepNames = (node) => { let hit = false; const w = (n) => { if (hit) return; if (ts.isIdentifier(n) && deepSym(target(checker.getSymbolAtLocation(n)))) { hit = true; return; } ts.forEachChild(n, w); }; w(node); return hit; };
  const deepSym = (sym) => { // every name a declaration's type holds, transitively
    if (!sym) return false;
    if (deepMemo.has(sym)) return deepMemo.get(sym);
    deepMemo.set(sym, false);
    let v = isChanged(sym);
    for (const d of sym.declarations ?? []) {
      if (v) break;
      const sf = d.getSourceFile();
      if (sf.isDeclarationFile && side.program.isSourceFileFromExternalLibrary(sf)) continue; // a library's types are the same on both sides
      const st = ts.isVariableDeclaration(d) ? d.parent?.parent : d;
      const parts = st && (ts.isVariableStatement(st) || ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) ? surfaceOf(st) : [d];
      v = parts.some((p) => deepNames(p));
    }
    deepMemo.set(sym, v); return v;
  };
  for (const f of files) {
    const sf = side.sourceFile(f); if (!sf || sf.isDeclarationFile) continue;
    if (annotationsOf(sf).some(ofType)) hits.push(f);
  }
  return hits;
}

// (lane r3-outside, design/typed-smallest-reach.md) the order a group's pending files are read in: by the size of the
// importer closure each one's reading emits (the reach the loop below computes, computed the same way here), smallest
// first, ties in the order they came. A file a thousand files import costs its reading minutes (n8n#42275:
// data-table-proxy.service.ts, 1888 files, about 174 CPU s); read first, it spent the group's share and the files after
// it were never read. A file whose reach cannot be told (no source file on a side, a file declaring globals: the
// whole group) goes last. LEAN_BREAK=typed-smallest-reach: the order they came in, as before
function reachSizeOf(c, parent, head, by, all) {
  if (broken('w1f-closure')) return 1;
  const sides = [parent.sourceFile(c.abs), head.sourceFile(c.abs)];
  if ((c.parent === null ? sides.slice(1) : sides).some((sf) => !sf || declaresGlobals(sf))) return Infinity;
  const named = broken('typed-reach-by-name') ? null : byNameReach(c, parent, head, by); // (lane r3-outside) the reach the loop reads
  if (named) return [...named].filter((f) => all.has(f) || f === c.abs).length;
  const reach = new Set([c.abs]);
  const queue = [c.abs];
  expandReach(queue, by, reach);
  return [...reach].filter((f) => all.has(f) || f === c.abs).length;
}
export function smallestReachFirst(pending, sizeOf) {
  if (broken('typed-smallest-reach') || pending.length < 2) return pending;
  const sized = pending.map((c, k) => ({ c, k, n: sizeOf(c) }));
  sized.sort((a, b) => (a.n === b.n ? a.k - b.k : a.n < b.n ? -1 : 1));
  return sized.map((x) => x.c);
}

// the sentence of a row the reading decided (a unit of a file whose emit differs: its own reading, `unit`)
export function typedReason(t, unit = null) {
  // (lane hs-new-code) an added file: no parent emit; its types unit is decided by the head emitted without its own text
  if (t.added && unit && t.units?.[unit]?.toolRead) return `new file: the head emitted without this unit's text equals the head's, but ${t.units[unit].toolRead}: no comment the runtime ignores`; // (lane r3-outside, toolRead)
  if (t.added && unit && t.units?.[unit]?.equal && t.units[unit].comments) return `new file: its text is comments the runtime does not read: the head emitted without it differs from the head's only in comments (a pinned comment, blank lines), and in no other file that reads it (${t.files} file(s) read: this file and every file that imports it)`; // (lane r3-outside, ownTextDiffers)
  if (t.added && unit && t.units?.[unit]?.equal) return `new file: its type declarations emit no JavaScript: the head emitted without them is byte-equal to the head's in every file that reads them (${t.files} file(s) read: this file and every file that imports it)`;
  if (t.added) return `new file: no parent emit to compare with${unit && t.units?.[unit] ? `; without this unit's text the emit differs in ${t.units[unit].differs.slice(0, 3).join(', ')}${t.units[unit].why ? `: ${t.units[unit].why}` : ''}` : ''}`;
  if (unit && t.units?.[unit]?.equal) return `this unit's own change is erased by the compiler: the head emitted with this unit's parent text is byte-equal to the head's (${t.files} file(s) read); the file's emit differs elsewhere (${t.differs.slice(0, 3).join(', ')})`;
  if (t.equal) return `the emitted JavaScript is byte-equal on both sides (${t.files} file(s) read: this file and every file whose emit its types can reach); the change is erased by the compiler${t.errors.head > t.errors.parent ? `; the head has ${t.errors.head - t.errors.parent} more type error(s) in this file` : ''}`;
  if (t.differs?.length) return `the emitted JavaScript differs in ${t.differs.slice(0, 3).join(', ')}${t.differs.length > 3 ? ` and ${t.differs.length - 3} more` : ''}${t.unchangedDiffers?.length ? `; ${t.unchangedDiffers.slice(0, 3).join(', ')} unchanged: its emit reads this change's types` : ''}`;
  return t.reason ?? 'the typed reading made no decision';
}
