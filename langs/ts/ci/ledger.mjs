// The version-control frame exists before parsing or unit admission. No source text is persisted.
import fs from 'node:fs';
import { ts, topLevelFunctions, MODULE_UNIT, TYPES_UNIT, sourceText, implicitConstructorUnit } from '../common.mjs';
import { jsxTextChar } from '../exec/flow-syntax.mjs'; // (lane m-hard-ask-flow-file-level) what the units' reading counts as no failure
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { broken } from '../break.mjs'; import { PARSER_STRUCTURAL_CODES } from '../exec/runtime-messages.mjs'; import { SCHEMA_EXT } from '../exec/conventions.mjs'; // the one --break convention (A6; names in tests/break.mjs); (lane m-reach) the parser's structural codes
import { builtOutput, sameButWhitespace } from './built-output.mjs'; // (lane m-built-output, design/built-output.md)
import { spawnSync } from 'node:child_process';
import { isComponent, compileComponent, partOf, spansOfLine, componentLines, componentStyles, compareStyles } from '../components.mjs'; // (lane hs-components) a file a compiler of the repository turns into a module

const hash = value => createHash('sha256').update(value).digest('hex');
const id = value => hash(JSON.stringify(value));
const git = (repo, args) => {
  const r = spawnSync('git', ['-C', repo, ...args], { maxBuffer: 1 << 28, env: { ...process.env, LC_ALL: 'C' } });
  if (r.status !== 0) throw new Error(`git ledger: exit ${r.status}: ${r.stderr.toString().trim()}`);
  return r.stdout;
};
export const sensitivePath = file => file.split(/[\\/]/).some(p => /^(?:\.env(?:\..*)?|\.npmrc|\.netrc|id_rsa.*)$|\.(?:pem|key|p12|pfx|jks)$/i.test(p));

// The kind of a changed file (design/da-file-kind.md): read from its extension, from the whole name a tool reads it by
// (package.json, yarn.lock, Makefile; a dot-name such as .gitignore) and from its text, never from a folder's name or a
// word inside a name. A JavaScript or TypeScript file is code wherever it lives and whatever marks it generated: its
// edits outside every listed unit go to its module or types unit as any code file's do. It is a test only when its own
// evaluation registers cases (a module-scope call of describe, it, test, ... that the file does not define itself), so
// a helper in a tests folder is code. A text file that is not code takes its kind from its extension and its text: a
// generated marker, a JSON lock (lockfileVersion), a JSON Schema document ($schema of json-schema.org), a JSON settings
// file (compilerOptions, or a $schema naming another schema it obeys), else the extension's kind.
// LEAN_BREAK=da-file-kind-path (tests/da-file-kind.mjs): the kind read from words in the path, as before this lane.
// (lane m-built-output, design/built-output.md) a JavaScript or TypeScript file whose text a build wrote (ci/built-output.mjs:
// the one table of content signals) is `built-output`: an artefact, whatever its name or folder. LEAN_BREAK=built-output
export function artifactClass(file, text = '') {
  if (broken('da-file-kind-path')) return pathClass(file, text);
  const name = file.split(/[\\/]/).pop(), low = name.toLowerCase(), ext = path.extname(low), stem = low.split('.')[0];
  if (/\.[cm]?[jt]sx?$/.test(low)) return builtOutput(text) ? 'built-output' : registersCases(name, text) ? 'test' : 'source';
  if (LOCK_NAMES.has(low) || ext === '.lock' || ext === '.lockb') return 'lockfile';
  if (/(?:@generated|code generated .*do not edit)/i.test(text.slice(0, 2048))) return 'generated';
  if (/^\.(?:json5?|jsonc)$/.test(ext)) return jsonKind(name, text);
  if (SCHEMA_EXT.test(ext)) return 'schema'; // (lane m-reach) the conventions table
  if (BUILD_NAMES.has(stem) || /^\.(?:sh|bash|zsh|bat|cmd|ps1|mk|dockerfile)$/.test(ext) || (!ext && text.startsWith('#!'))) return 'build';
  if ((!ext && DOC_NAMES.has(low)) || /^\.(?:md|mdx|markdown|rst|txt|adoc)$/.test(ext)) return 'doc';
  if (low.startsWith('.') || /^\.(?:ya?ml|toml|ini|cfg|conf|properties)$/.test(ext)) return 'config';
  if (/^\.(?:csv|tsv|xml|sql|jsonl|ndjson)$/.test(ext)) return 'data';
  return 'non-source';
}
// whole names a tool reads by that name, never a word inside a name
const LOCK_NAMES = new Set(['package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lock', 'bun.lockb', 'cargo.lock', 'poetry.lock', 'gemfile.lock', 'composer.lock', 'go.sum', 'uv.lock', 'flake.lock']);
const BUILD_NAMES = new Set(['makefile', 'gnumakefile', 'dockerfile', 'containerfile', 'cmakelists', 'justfile', 'procfile', 'rakefile', 'jenkinsfile', 'vagrantfile']);
const DOC_NAMES = new Set(['readme', 'license', 'licence', 'copying', 'changelog', 'changes', 'contributing', 'notice', 'authors', 'security', 'code_of_conduct']);
// the names a test runner's module scope registers cases with (vitest, jest, mocha, node:test, bun:test, playwright)
const CASE_CALLS = new Set(['describe', 'it', 'test', 'suite', 'bench', 'specify', 'fdescribe', 'xdescribe', 'fit', 'xit', 'xtest']);

// A code file is a test when its module scope (outside every function, class and object member) runs a test: it calls
// one of CASE_CALLS, directly or through a member or a call of it (test.skip(...), describe.each(rows)(...)), that the
// file does not declare itself (an import is the runner's or a fixture's: playwright's `test` comes from a fixtures
// file), or it calls a binding it imports or requires from a test runner or an assertion module (node's own tests:
// `assert.throws(...)` at module scope, `node:assert` required). A helper that imports `expect` only for its functions
// runs nothing at load, so it is code.
const TEST_MODULES = /^(?:node:)?(?:assert(?:\/strict)?|test)$|^(?:vitest|@jest\/globals|jest|mocha|chai|bun:test|@playwright\/test|ava|tap|uvu(?:\/.*)?|expect|power-assert)$/;
function registersCases(name, text) {
  if (!text || !/\b(?:describe|it|test|suite|bench|specify|fdescribe|xdescribe|fit|xit|xtest|assert|expect|chai)\b/.test(text)) return false;
  let sf; try { sf = ts.createSourceFile(name, sourceText(text, name), ts.ScriptTarget.Latest, false); } catch { return false; }
  const own = new Set(), fromTest = new Set();
  const required = (e) => { while (e && (ts.isPropertyAccessExpression(e) || ts.isAwaitExpression(e) || ts.isParenthesizedExpression(e))) e = e.expression; return e && ts.isCallExpression(e) && ((ts.isIdentifier(e.expression) && e.expression.text === 'require') || e.expression.kind === ts.SyntaxKind.ImportKeyword) && e.arguments[0] && ts.isStringLiteralLike(e.arguments[0]) ? e.arguments[0].text : null; };
  const bind = (n, into) => { if (ts.isIdentifier(n)) into.add(n.text); else if (ts.isObjectBindingPattern(n) || ts.isArrayBindingPattern(n)) for (const el of n.elements) if (!ts.isOmittedExpression(el)) bind(el.name, into); };
  for (const s of sf.statements) {
    if ((ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s)) && s.name) own.add(s.name.text);
    if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) { const m = required(d.initializer); if (m === null) bind(d.name, own); else if (TEST_MODULES.test(m)) bind(d.name, fromTest); }
    if (ts.isImportDeclaration(s) && ts.isStringLiteral(s.moduleSpecifier) && TEST_MODULES.test(s.moduleSpecifier.text) && s.importClause) {
      const c = s.importClause; if (c.name) fromTest.add(c.name.text);
      if (c.namedBindings) { if (ts.isNamespaceImport(c.namedBindings)) fromTest.add(c.namedBindings.name.text); else for (const el of c.namedBindings.elements) fromTest.add(el.name.text); }
    }
  }
  const root = (e) => { while (ts.isCallExpression(e) || ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e) || ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e)) e = e.expression; return e; };
  let found = false;
  const visit = (n) => {
    if (found || ts.isFunctionLike(n) || ts.isClassLike(n) || ts.isObjectLiteralExpression(n)) return;
    if (ts.isCallExpression(n)) { const r = root(n.expression); if (ts.isIdentifier(r) && ((CASE_CALLS.has(r.text) && !own.has(r.text)) || fromTest.has(r.text))) { found = true; return; } }
    ts.forEachChild(n, visit);
  };
  sf.statements.forEach(visit);
  return found;
}

// A JSON file's kind from its own top-level keys (read by the tolerant JSON parser: comments and trailing commas allowed)
function jsonKind(name, text) {
  if (LOCK_NAMES.has(name.toLowerCase())) return 'lockfile';
  let keys = new Map();
  try {
    const top = ts.parseJsonText(name, text).statements[0]?.expression;
    if (top && ts.isObjectLiteralExpression(top)) for (const p of top.properties) if (p.name && (ts.isStringLiteral(p.name) || ts.isIdentifier(p.name))) keys.set(p.name.text, p.initializer);
  } catch { return 'data'; }
  if (keys.has('lockfileVersion')) return 'lockfile';
  const schema = keys.get('$schema'), schemaText = schema && ts.isStringLiteral(schema) ? schema.text : null;
  if (schemaText && /^https?:\/\/json-schema\.org\//.test(schemaText)) return 'schema';
  if (schemaText || keys.has('compilerOptions') || name.toLowerCase() === 'package.json' || name.startsWith('.')) return 'config';
  return 'data';
}

// The kind as it was read before lane da-file-kind: words in the path decide it (the break above).
function pathClass(file, text = '') {
  const p = file.toLowerCase();
  if (/(^|\/)(?:package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|cargo\.lock|poetry\.lock|.*\.lock)$/.test(p)) return 'lockfile';
  if (/(^|\/)(?:generated|__generated__|dist|vendor)\//.test(p) || /(?:@generated|code generated .*do not edit)/i.test(text.slice(0, 2048))) return 'generated';
  if (/schema|\.(?:graphql|proto|avsc)$/.test(p)) return 'schema';
  if (/(^|\/)(?:test|tests|__tests__|spec|specs)\/|\.(?:test|spec)\.[^.]+$/.test(p)) return 'test';
  if (/(^|\/)(?:docs?|readme|license|changelog)(?:[./]|$)|\.(?:md|rst|txt)$/.test(p)) return 'doc';
  if (/(^|\/)(?:makefile|dockerfile|cmakelists\.txt)|(^|\/)(?:build|scripts)\/|\.(?:sh|bat|ps1)$/.test(p)) return 'build';
  if (/(^|\/)(?:\.[^/]+|package\.json|tsconfig[^/]*|.*config[^/]*)$|\.(?:ya?ml|toml|ini)$/.test(p)) return 'config';
  if (/\.(?:json|csv|tsv|xml|sql)$/.test(p)) return 'data';
  if (/\.(?:[cm]?[jt]sx?)$/.test(p)) return 'source';
  return 'non-source';
}

const zero = oid => /^0+$/.test(oid);

// One side's bytes read as binary (lane w9bb): a NUL byte anywhere, except in a JavaScript or TypeScript file whose bytes
// are valid UTF-8. A NUL is a legal character of source text (a string or template literal can hold one raw, n8n's
// quickjs-bridge.ts does: `${ctorName}\0${...}`); the parser reads the file and git calls it text (its own test reads
// only the first 8000 bytes). A source file that is not UTF-8 stays binary. LEAN_BREAK=w9bb-source-nul: any NUL is binary
const utf8 = new TextDecoder('utf-8', { fatal: true });
export function binaryBytes(file, bytes) {
  if (!bytes || !bytes.includes(0)) return false;
  if (broken('w9bb-source-nul') || !/\.[cm]?[jt]sx?$/i.test(file)) return true;
  try { utf8.decode(bytes); return false; } catch { return true; }
}

// A move git's rename detection did not pair (design/w9l-bounded-and-moves.md): an added and a deleted source file of the
// same change pair when they hold the same functions by name, each the other's one best match (the most shared names, no
// tie), the shared names at least half of the smaller side's. Git pairs by text similarity (at least 50 %), so a move
// that also edits the moved functions enough (a dropped block, a rewritten body) reads as an added file with no parent
// and a deleted one; the names of its functions are still the old file's. `named(oid, path)` lists a blob's top-level
// function names, null when it cannot be read.
export function pairMoves(records, named) {
  const isSource = (p) => /\.[cm]?[jt]sx?$/.test(p);
  const added = records.filter((r) => r.status === 'A' && isSource(r.newName)), deleted = records.filter((r) => r.status === 'D' && isSource(r.oldName));
  if (!added.length || !deleted.length || broken('w9l-moves')) return records;
  const names = new Map([...added.map((r) => [r, named(r.newOid, r.newName)]), ...deleted.map((r) => [r, named(r.oldOid, r.oldName)])]);
  const shared = (a, d) => { const A = names.get(a), D = names.get(d); if (!A?.size || !D?.size) return 0; let n = 0; for (const x of A) if (D.has(x)) n++; return n * 2 >= Math.min(A.size, D.size) ? n : 0; };
  const best = (r, others, score) => { let top = 0, at = null, tie = false; for (const o of others) { const n = score(r, o); if (n > top) { top = n; at = o; tie = false; } else if (n && n === top) tie = true; } return tie ? null : at; };
  const pairs = new Map();
  for (const a of added) { const d = best(a, deleted, shared); if (d && best(d, added, (x, y) => shared(y, x)) === a) pairs.set(d, a); }
  if (!pairs.size) return records;
  const paired = new Set([...pairs.keys(), ...pairs.values()]);
  const out = [];
  for (const r of records) {
    if (!paired.has(r)) { out.push(r); continue; }
    if (r.status !== 'D') continue; // the added side rides on its deleted side's record
    const a = pairs.get(r);
    out.push({ oldMode: r.oldMode, newMode: a.newMode, oldOid: r.oldOid, newOid: a.newOid, status: 'R', similarity: '', oldName: r.oldName, newName: a.newName, pairedBy: 'units' });
  }
  return out;
}
// Git's NUL-delimited raw format keeps spaces, tabs, newlines and rename pairs unambiguous.
export function buildChangeManifest({ repo, base, head = 'WORKTREE' }) {
  const before = git(repo, ['rev-parse', '--verify', `${base}^{commit}`]).toString().trim();
  const after = head === 'WORKTREE' ? head : git(repo, ['rev-parse', '--verify', `${head}^{commit}`]).toString().trim();
  const refs = [before, ...(after === 'WORKTREE' ? [] : [after])];
  const raw = git(repo, ['diff', '--no-ext-diff', '--no-textconv', '--raw', '--no-abbrev', '-z', '-M', ...refs, '--']).toString().split('\0');
  // numstat prints `-\t-` for every path git itself treats as binary, including a `.gitattributes` -diff/binary path.
  const numstat = git(repo, ['diff', '--no-ext-diff', '--no-textconv', '--numstat', '-z', '-M', ...refs, '--']).toString().split('\0');
  const gitBinary = new Set();
  for (let i = 0; i < numstat.length && numstat[i];) {
    const m = numstat[i++].match(/^(-|\d+)\t(-|\d+)\t(.*)$/s);
    if (!m) throw new Error('unrecognized git numstat record');
    const names = m[3] ? [m[3]] : [numstat[i++], numstat[i++]];
    if (m[1] === '-' && m[2] === '-') for (const n of names) gitBinary.add(n);
  }
  // a path an attribute declares binary or not diffable, at the head (the working tree's attributes for the working tree)
  const declaredBinary = (name) => /: diff: unset$/m.test(git(repo, ['check-attr', ...(after === 'WORKTREE' ? [] : ['--source', after]), 'diff', '--', name]).toString());
  const files = [], edits = [], sources = new Map(), components = new Map();
  let records = [];
  for (let i = 0; i < raw.length && raw[i];) {
    const match = raw[i++].match(/^:(\d+) (\d+) ([a-f0-9]+) ([a-f0-9]+) ([A-Z])(\d*)$/);
    if (!match) throw new Error('unrecognized git raw record');
    const [, oldMode, newMode, oldOid, newOid, status, similarity] = match;
    const oldName = raw[i++], newName = status === 'R' || status === 'C' ? raw[i++] : oldName;
    records.push({ oldMode, newMode, oldOid, newOid, status, similarity, oldName, newName });
  }
  // the head's bytes of an added file: its blob, or the working tree's file when the head is the working tree
  // (the lead, design/hs-side-read.md) a file of one side as that side holds it: the commit's blob, or the worktree's file
  const sideReads = new Map();
  const sideRead = (ref) => {
    if (!sideReads.has(ref)) {
      const texts = new Map();
      sideReads.set(ref, Object.assign((rel) => {
        if (!texts.has(rel)) { let t = null; try { t = (ref === 'WORKTREE' ? fs.readFileSync(path.join(repo, rel)) : git(repo, ['cat-file', 'blob', `${ref}:${rel}`])).toString('utf8'); } catch { /* not on this side */ } texts.set(rel, t); }
        return texts.get(rel);
      }, { side: ref }));
    }
    return sideReads.get(ref);
  };
  const blobText = (oid, name) => (after === 'WORKTREE' && zero(oid) ? fs.readFileSync(path.join(repo, name)) : git(repo, ['cat-file', 'blob', oid])).toString('utf8');
  records = pairMoves(records, (oid, name) => { try { const sf = ts.createSourceFile(name, sourceText(blobText(oid, name), name), ts.ScriptTarget.Latest, true); return new Set([...topLevelFunctions(sf).values()].filter((u) => !u.enclosingUnit).map((u) => u.name)); } catch { return null; } });
  for (const { oldMode, newMode, oldOid, newOid, status, similarity, oldName, newName, pairedBy } of records) {
    const file = { id: id([before, after, oldName, newName, oldMode, newMode, oldOid, newOid]), file: newName,
      oldPath: status === 'A' ? null : oldName, newPath: status === 'D' ? null : newName,
      oldMode, newMode, oldOid, newOid, status, ...(similarity ? { similarity: Number(similarity) } : {}), ...(pairedBy ? { pairedBy } : {}), edits: [], hunks: [] };
    const add = (record) => {
      const edit = { id: id([file.id, file.edits.length, record]), fileId: file.id, file: file.file, class: file.class, ...record };
      file.edits.push(edit.id); edits.push(edit);
    };
    files.push(file);
    file.class = artifactClass(newName);
    try {
      if (sensitivePath(oldName) || sensitivePath(newName)) { file.kind = 'redacted'; add({ kind: file.kind, reason: 'secret-path' }); continue; }
      if (oldMode === '160000' || newMode === '160000') { file.kind = 'submodule'; add({ kind: file.kind }); continue; }
      // A symlink is an artifact: never follow it into a file outside the requested snapshot.
      if (oldMode === '120000' || newMode === '120000') { file.kind = 'symlink'; add({ kind: file.kind }); continue; }
      const oldBytes = zero(oldOid) ? null : git(repo, ['cat-file', 'blob', oldOid]);
      const newBytes = status === 'D' ? null : after === 'WORKTREE' ? fs.readFileSync(path.join(repo, newName)) : git(repo, ['cat-file', 'blob', newOid]);
      file.oldHash = oldBytes === null ? null : hash(oldBytes); file.newHash = newBytes === null ? null : hash(newBytes);
      if (after === 'WORKTREE') file.id = id([file.id, file.oldHash, file.newHash]);
      // git's binary verdict on a source file is its NUL guess (a NUL in the first 8000 bytes) unless an attribute declares
      // it (`binary`, `-diff`): a source file git only guessed binary whose sides are UTF-8 text is diffed as text (lane w9bb)
      const gitSays = gitBinary.has(newName) || gitBinary.has(oldName);
      file.nulText = gitSays && !broken('w9bb-source-nul') && [oldName, newName].every((n) => /\.[cm]?[jt]sx?$/i.test(n)) && !binaryBytes(oldName, oldBytes) && !binaryBytes(newName, newBytes) && ![oldName, newName].some((n) => declaredBinary(n));
      if (!file.nulText) delete file.nulText;
      if ((gitSays && !file.nulText) || binaryBytes(oldName, oldBytes) || binaryBytes(newName, newBytes)) { file.kind = 'binary'; add({ kind: file.kind }); continue; }
      const oldText = oldBytes?.toString('utf8') ?? null, newText = newBytes?.toString('utf8') ?? null;
      sources.set(file.id, { old: oldText, new: newText });
      file.class = artifactClass(newName, newText ?? oldText ?? '');
      // (lane m-built-output) built output on either side; an edit of whitespace alone keeps the route every file gets
      if (file.class !== 'built-output' && /\.[cm]?[jt]sx?$/i.test(newName) && oldText != null && newText != null && builtOutput(oldText)) file.class = 'built-output';
      if (file.class === 'built-output' && sameButWhitespace(oldText, newText)) file.class = 'source';
      // (lane hs-components, components.mjs) a component: each side compiled by the repository's own compiler, the emitted
      // module its unit source. Code when every side compiles; test data when the compiler is the repository's own source
      // (it builds that compiler, the components are its tests' input); else the named reason on every edit of the file
      if (isComponent(newName) || isComponent(oldName)) {
        const sides = { old: oldText == null ? null : compileComponent(repo, oldName, oldText, sideRead(before)), new: newText == null ? null : compileComponent(repo, newName, newText, sideRead(after)) };
        const failed = ['old', 'new'].find((s) => sides[s]?.reason);
        if ((sides.new ?? sides.old)?.own) file.class = 'test'; // the compiler's own test input (components.mjs compilerFor)
        else if (failed) file.componentReason = sides[failed].reason + (sides.old && sides.new && !sides[failed === 'old' ? 'new' : 'old'].reason ? ` (the ${failed === 'old' ? 'parent' : 'head'} side)` : '');
        else {
          components.set(file.id, sides);
          // (lane p-components) each side's compiled stylesheet, compiled when a style line of the file changed (styleRoute)
          const sheets = {};
          Object.defineProperty(sides, 'stylesheet', { value: (s) => (sheets[s] ??= (s === 'old' ? oldText : newText) == null ? null : componentStyles(repo, s === 'old' ? oldName : newName, s === 'old' ? oldText : newText, sideRead(s === 'old' ? before : after))) });
          const c = (sides.new ?? sides.old).compiler;
          file.component = { compiler: c.name, version: c.version, ext: (sides.new ?? sides.old).ext };
          file.class = c.own ? 'test' : 'source';
        }
      }
      file.kind = status === 'A' ? 'added' : status === 'D' ? 'deleted' : status === 'R' ? 'rename/move' : file.oldHash === file.newHash && oldMode !== newMode ? 'mode-only' : 'text';
      // Diff by paths against the same trees; no textconv, external diff, or repository diff driver is executed.
      const patch = pairedBy ? pairedPatch(repo, oldText, newText) : git(repo, ['diff', '--no-ext-diff', '--no-textconv', '--unified=0', '--no-color', '-M', ...(file.nulText ? ['--text'] : []), ...refs, '--', oldName, ...(oldName === newName ? [] : [newName])]).toString(); // a pair git did not make: the two texts diffed as they are
      for (const h of patch.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
        const oldSpan = { start: +h[1], count: +(h[2] ?? 1) }, newSpan = { start: +h[3], count: +(h[4] ?? 1) };
        const hunk = { id: id([file.id, oldSpan, newSpan]), old: oldSpan, new: newSpan };
        file.hunks.push(hunk);
        // Lines are the atomic intervals of this ledger. Deletions and additions keep independent snapshot ownership.
        for (const [side, span] of [['old', oldSpan], ['new', newSpan]]) for (let line = span.start; line < span.start + span.count; line++) {
          add({ kind: 'text', hunkId: hunk.id, side, old: side === 'old' ? { start: line, count: 1 } : { start: oldSpan.start, count: 0 }, new: side === 'new' ? { start: line, count: 1 } : { start: newSpan.start, count: 0 } });
        }
      }
      if (status === 'R' || (!zero(oldMode) && !zero(newMode) && oldMode !== newMode) || !file.edits.length) add({ kind: file.kind === 'text' ? 'metadata' : file.kind });
    } catch (e) {
      file.kind ??= 'unreadable'; file.error = e.code ?? e.name;
      add({ kind: 'failure', reason: 'read-failure' });
    }
  }
  const manifest = { schema: 'lean/change-ledger/v1', base: before, head: after, files, edits };
  manifest.id = id([before, after, files.map(f => [f.id, f.oldHash, f.newHash])]);
  Object.defineProperty(manifest, 'sources', { value: sources });
  Object.defineProperty(manifest, 'components', { value: components }); // file id -> { old, new } compiled sides (components.mjs)
  Object.defineProperty(manifest, 'root', { value: repo }); // where a component's compiler resolves from (routeChanges' reversal test)
  return manifest;
}

// the hunks of a pair pairMoves made: git's own diff of the two texts, outside any repository (no attribute, driver or
// configuration of the repository applies); exit 1 is git's "they differ"
function pairedPatch(repo, oldText, newText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-move-'));
  try {
    fs.writeFileSync(path.join(dir, 'a'), oldText ?? ''); fs.writeFileSync(path.join(dir, 'b'), newText ?? '');
    const r = spawnSync('git', ['diff', '--no-index', '--no-ext-diff', '--no-textconv', '--unified=0', '--no-color', 'a', 'b'], { cwd: dir, maxBuffer: 1 << 28, env: { ...process.env, LC_ALL: 'C', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' } });
    if (r.status !== 0 && r.status !== 1) throw new Error(`git diff --no-index: exit ${r.status}: ${r.stderr.toString().trim()}`);
    return r.stdout.toString();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

export function reconcileEdits(manifest) {
  const expected = manifest.files.flatMap(f => f.edits), actual = manifest.edits.map(e => e.id);
  if (new Set(actual).size !== actual.length || new Set(expected).size !== expected.length) throw new Error('duplicate edit identity');
  const buckets = { unit: [], artifact: [], unassigned: [] }, classes = {};
  for (const e of manifest.edits) {
    if (!buckets[e.primary?.kind]) throw new Error(`edit without primary route: ${e.id}`);
    buckets[e.primary.kind].push(e.id);
    (classes[e.class] ??= { unit: [], artifact: [], unassigned: [] })[e.primary.kind].push(e.id);
  }
  const expectedSet = new Set(expected), actualSet = new Set(actual);
  const missing = expected.filter(x => !actualSet.has(x)), unexpected = actual.filter(x => !expectedSet.has(x));
  return { expected, ...buckets, classes, missing, unexpected, complete: !missing.length && !unexpected.length };
}

// (lane hs-components) whether a component line's edit meets the component's code only the browser runs: the line's
// changed columns (against the paired line of the other side when its hunk changes as many lines as it keeps, else the
// whole line) meet one of `comp.browserRanges` (components.mjs: event attributes, directives, `$effect`)
function meetsBrowser(comp, texts, file, edit) {
  const side = edit.side, other = side === 'old' ? 'new' : 'old', line = edit[side].start;
  const lines = (texts?.[side] ?? '').split('\n'), own = lines[line - 1] ?? '';
  const h = file.hunks.find((x) => x.id === edit.hunkId);
  let a = 0, b = own.length;
  if (h && h.old.count === h.new.count) {
    const pair = (texts?.[other] ?? '').split('\n')[h[other].start + (line - h[side].start) - 1] ?? '';
    let p = 0; while (p < own.length && p < pair.length && own[p] === pair[p]) p++;
    let q = 0; while (q < own.length - p && q < pair.length - p && own[own.length - 1 - q] === pair[pair.length - 1 - q]) q++;
    a = p; b = Math.max(p + 1, own.length - q);
  }
  let at = 0; for (let i = 0; i < line - 1; i++) at += lines[i].length + 1;
  return comp.browserRanges.some(([s, e]) => s < at + b && at + a < e);
}

// Syntax is evidence attached to an existing edit, never the condition for registering it.
export function routeChanges(manifest) {
  for (const file of manifest.files) {
    file.units = { old: [], new: [] };
    const readings = {};
    for (const side of ['old', 'new']) {
      const comp = manifest.components?.get(file.id)?.[side]; // (lane hs-components) a component's side: its emitted module is read
      const text = comp ? comp.code : manifest.sources.get(file.id)?.[side];
      if (text == null || (!comp && !/\.[cm]?[jt]sx?$/.test(file.file))) continue;
      if (file.class === 'built-output') continue; // (lane m-built-output) built output is not parsed: it has no units
      // A parser or lister exception (e.g. stack exhaustion on deep nesting) is a record on this side, never a lost change.
      let sf;
      try {
        { const name = ((side === 'old' ? file.oldPath : file.newPath) ?? file.file) + (comp ? comp.ext : ''); sf = ts.createSourceFile(name, comp ? text : sourceText(text, name), ts.ScriptTarget.Latest, true); } // the text a program's host reads (common.mjs sourceText)
        // a component's unit lines are the component's own (componentLines: the lines its emitted code maps back to)
        const place = (a, b) => (comp ? componentLines(comp, a, b) : [a, b]);
        file.units[side] = [...topLevelFunctions(sf).values()].map(u => { const [start, end] = place(sf.getLineAndCharacterOfPosition(u.node.getStart(sf)).line + 1, sf.getLineAndCharacterOfPosition(u.node.getEnd()).line + 1); return { name: u.name, side, file: file.file,
          start, end,
          offset: u.node.getStart(sf), stop: u.node.getEnd(), id: id([file.id, side, u.name, u.node.pos, u.node.end]) }; });
      } catch (e) {
        file.units[side] = [];
        (file.parseFailures ??= {})[side] = [{ exception: e.name, message: String(e.message).slice(0, 120) }];
        continue;
      }
      readings[side] = sf;
      const diagnostics = sf.parseDiagnostics.map(d => ({ code: d.code, start: d.start, length: d.length }));
      // Recoverable diagnostics leave a complete tree (TypeScript always builds one); they are evidence, never a route
      // on their own: a diagnostic elsewhere in the file must not hide a changed function the checker can still read.
      if (diagnostics.length) (file.parseDiagnostics ??= {})[side] = diagnostics;
    }
    // (lane m-hard-survivors, design/unparsed-data.md) a code file that parses on no side it has (multi-file test baselines
    // named .js, a fixture of invalid syntax) is no code unit: its edits are data, each naming the first parse error, and
    // no unit of it is listed for a run or a test: every edit is a parse failure naming that error, a unit it touches included
    // (before, an edit outside the diagnostics went to a unit the recovered tree listed, and lean wrote a test that imports
    // the file: typescript-go#4712 baselines). A file that parses on one side keeps the rule above. LEAN_BREAK=unparsed-data
    if (!manifest.components?.get(file.id) && /\.[cm]?[jt]sx?$/.test(file.file) && !broken('unparsed-data')) {
      // structural: the parser had to invent or skip a token ("';' expected", "Expression expected", an unexpected token or
      // character); a recoverable check of a token it read whole (a legacy octal, a strict-mode word) is no such failure
      // (lane m-hard-ask-flow-file-level) a `>` or a `}` in JSX text ("Did you mean `{'>'}`") is no such failure: TypeScript
      // reads it as the child's text and the tree is whole, and the units' reading (exec/flow-syntax.mjs rule F1) counts it as
      // none, so a file it alone marks is code, its units run. LEAN_BREAK=unparsed-jsx-text: a failure, as before
      const structural = (sf) => (sf?.parseDiagnostics ?? []).filter((d) => PARSER_STRUCTURAL_CODES.has(d.code) && (broken('unparsed-jsx-text') || !jsxTextChar(d))); // (lane m-reach, design/runtime-message-table.md) by the parser's codes, not its English words
      const sides = ['old', 'new'].filter((s) => manifest.sources.get(file.id)?.[s] != null), bad = sides.filter((s) => structural(readings[s]).length);
      if (sides.length && bad.length === sides.length) {
        const sf = readings[bad[bad.length - 1]], d = structural(sf)[0];
        file.unparsed = `does not parse as ${/\.[cm]?tsx?$/.test(file.file) ? 'TypeScript' : 'JavaScript'} (line ${sf.getLineAndCharacterOfPosition(d.start).line + 1}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ').slice(0, 100)})`;
      }
    }
    // Split an edited line at unit and top-level statement boundaries. A line containing both
    // a function and a module-level mutation must retain both obligations.
    const expanded = [];
    const comps = manifest.components?.get(file.id);
    for (const edit of manifest.edits.filter(e => e.fileId === file.id)) {
      const sf = readings[edit.side];
      if (edit.kind === 'text' && file.componentReason) { expanded.push({ ...edit, component: 'unread' }); continue; }
      if (edit.kind !== 'text' || !sf || file.parseFailures?.[edit.side]) { expanded.push(edit); continue; }
      if (comps) { // (lane hs-components) a component line: the spans of the emitted module it maps to, or the part it is
        const comp = comps[edit.side], line = edit[edit.side].start;
        const part = partOf(comp, line), spans = part === 'code' ? spansOfLine(comp, line) : [];
        if (part !== 'code') expanded.push({ ...edit, component: part });
        else if (comp.browserRanges?.length && !broken('hs-components-browser') && meetsBrowser(comp, manifest.sources.get(file.id), file, edit)) expanded.push({ ...edit, component: 'browser-only' });
        else if (!spans.length) expanded.push({ ...edit, component: 'not-emitted' });
        else for (const [start, stop] of spans) expanded.push({ ...edit, id: spans.length === 1 ? edit.id : id([edit.id, start, stop]), offsets: { start, end: stop } });
        continue;
      }
      const starts = sf.getLineStarts(), begin = starts[edit[edit.side].start - 1], end = starts[edit[edit.side].start] ?? sf.text.length;
      const boundaries = [...new Set([begin, end, ...file.units[edit.side].flatMap(u => [u.offset, u.stop]), ...sf.statements.flatMap(n => [n.getStart(sf), n.end])].filter(p => p >= begin && p <= end))].sort((a, b) => a - b);
      const spans = [];
      for (let i = 0; i < boundaries.length - 1; i++) {
        const a = boundaries[i], b = boundaries[i + 1];
        if (!sf.text.slice(a, b).trim() && spans.length) spans[spans.length - 1][1] = b;
        else if (!sf.text.slice(a, b).trim() && i < boundaries.length - 2) boundaries[i + 1] = a;
        else spans.push([a, b]);
      }
      for (const [start, stop] of spans) expanded.push({ ...edit, id: spans.length === 1 ? edit.id : id([edit.id, start, stop]), offsets: { start, end: stop } });
    }
    // (lane hs-components) the emitted diff of a component (git's diff of the two emitted modules): the units each side's
    // changed emitted lines lie in (the smallest that holds them; outside every unit, the module unit for code the
    // module's evaluation runs, else the types unit). A component line no form of the module carries code for (a type,
    // a closing tag, a static attribute the compiler folds) is read through it: the compiler erased it when the emitted
    // modules are byte-equal on every form (inert, no JavaScript changed); else it is the change of every unit the
    // emitted diff touches; when only the browser's form differs, it is code only the browser runs
    let emittedDiff = null;
    const emittedTargets = () => {
      if (emittedDiff) return emittedDiff;
      emittedDiff = { equal: comps.old.code === comps.new.code, otherEqual: comps.old.otherForm === comps.new.otherForm, links: [] };
      if (emittedDiff.equal) return emittedDiff;
      const seen = new Set();
      const add = (side, a, b) => {
        const sf = readings[side]; if (!sf) return null;
        // every unit the changed lines lie in, the smallest first (a nested unit's row waits on its enclosing unit's)
        const inside = file.units[side].filter((u) => u.offset < b && a < u.stop).sort((x, y) => (x.stop - x.offset) - (y.stop - y.offset));
        const whole = (manifest.sources.get(file.id)?.[side] ?? '').split('\n').length;
        const targets = inside.length ? inside.map((u) => ({ id: u.id, file: file.file, unit: u.name, side, start: u.start, end: u.end }))
          : [{ id: id([file.id, evaluated(sf, a, b) && !broken('w1f-module') ? MODULE_UNIT : TYPES_UNIT]), file: file.file, unit: evaluated(sf, a, b) && !broken('w1f-module') ? MODULE_UNIT : TYPES_UNIT, side, start: 1, end: whole }];
        for (const t of targets) { if (seen.has(side + '\0' + t.unit)) continue; seen.add(side + '\0' + t.unit); emittedDiff.links.push(t); }
        // (lane p-components) the range's class for the types unit's own text: a unit's code, comments and blank text
        // alone (no token), the types unit's (routed there here), else the module's
        return inside.length ? 'code' : !tokenIn(treeReading(sf).tokens, a, b) ? 'comment' : targets[0].unit === TYPES_UNIT ? 'types' : 'module';
      };
      for (const h of pairedPatch(manifest.root, comps.old.code, comps.new.code).matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
        const hunk = { old: [+h[1], +(h[2] ?? 1)], new: [+h[3], +(h[4] ?? 1)], sides: {} };
        for (const [side, start, count] of [['old', +h[1], +(h[2] ?? 1)], ['new', +h[3], +(h[4] ?? 1)]]) {
          const sf = readings[side]; if (!sf || !count) continue;
          const st = sf.getLineStarts(), a = st[start - 1] ?? sf.text.length, b = st[start - 1 + count] ?? sf.text.length;
          hunk.sides[side] = { at: [a, b], kind: add(side, a, b) };
        }
        (emittedDiff.hunks ??= []).push(hunk);
      }
      return emittedDiff;
    };
    manifest.edits = manifest.edits.filter(e => e.fileId !== file.id).concat(expanded);
    file.edits = expanded.map(e => e.id);
    for (const edit of expanded) {
      edit.links = [];
      if (edit.kind !== 'text') {
        edit.primary = edit.kind === 'failure' ? { kind: 'unassigned', reason: edit.reason } : { kind: 'artifact', reason: edit.kind === 'redacted' ? 'secret-path' : edit.kind, class: file.class };
        continue;
      }
      const side = edit.side, span = edit[side], sf = readings[side];
      if (file.class === 'built-output') { edit.primary = { kind: 'artifact', reason: 'built-output', class: file.class }; continue; } // (lane m-built-output) one artifact row for the file
      if (file.unparsed && !edit.component) { edit.primary = { kind: 'unassigned', reason: 'parse-failure', detail: file.unparsed, side: edit.side }; continue; } // (design/unparsed-data.md) every edit, a unit it touches included
      // (lane hs-components) a component line the emitted module holds no code for: a style block (how the page looks:
      // no JavaScript changes, and no instrument reads it, so never "the same"); code only the browser's module carries
      // (an event handler or an effect the server render drops); a compiler that is missing or failed (its reason); else
      // text no form of the module carries (a type, a blank line): blank is inert, the rest the types unit's (its
      // reading is the emitted modules' equality, PASS-typed only when they are byte-equal)
      if (edit.component) {
        const compText = (manifest.sources.get(file.id)?.[side] ?? '').split('\n')[span.start - 1] ?? '';
        if (edit.component === 'unread') edit.primary = { kind: 'unassigned', reason: file.componentReason, side };
        else if (edit.component === 'style') edit.primary = styleRoute(comps, compText, side);
        else if (edit.component === 'custom') edit.primary = { kind: 'unassigned', reason: 'component custom block', side };
        else if (edit.component === 'browser-only') edit.primary = { kind: 'unassigned', reason: 'component code only the browser module runs', side };
        else if (!compText.trim()) edit.primary = { kind: 'unassigned', reason: 'whitespace', inert: true, side };
        else if (!comps?.old || !comps?.new) { // a component one side lacks: the line is its side's whole module's
          const link = { id: id([file.id, MODULE_UNIT]), file: file.file, unit: MODULE_UNIT, side, start: 1, end: (manifest.sources.get(file.id)?.[side] ?? '').split('\n').length };
          edit.links = [link]; edit.primary = { kind: 'unit', ...link };
        } else {
          const t = emittedTargets();
          if (t.equal && t.otherEqual && !broken('hs-components-erased')) edit.primary = { kind: 'unassigned', reason: 'no emitted code', inert: true, side };
          else if (!t.links.length) edit.primary = { kind: 'unassigned', reason: 'component code only the browser module runs', side };
          else {
            edit.links = t.links.slice();
            const own = t.links.filter((l) => l.side === side), first = (own.length ? own : t.links)[0];
            edit.primary = { kind: 'unit', id: first.id, file: file.file, unit: first.unit, side: first.side, start: first.start, end: first.end };
          }
        }
        edit.context = { reason: `component ${edit.component}`, parent: null };
        continue;
      }
      // (lane hs-components) a component whose server forms are byte-equal while its browser forms differ: its change is
      // code only the browser runs, whatever line the map places it on (the server form's equality is no claim about it)
      if (comps?.old && comps?.new && comps.new.otherForm && !broken('hs-components-browser')) { const t = emittedTargets(); if (t.equal && !t.otherEqual) { edit.primary = { kind: 'unassigned', reason: 'component code only the browser module runs', side }; edit.context = { reason: 'component browser-only', parent: null }; continue; } }
      const touched = file.units[side].filter(u => edit.offsets ? u.offset < edit.offsets.end && edit.offsets.start < u.stop : u.start <= span.start && span.start <= u.end);
      edit.links = touched.map(u => ({ id: u.id, file: file.file, unit: u.name, side, start: u.start, end: u.end }));
      let syntax;
      try { syntax = file.parseFailures?.[side] ? { reason: 'parse-failure', parent: null } : sf ? syntaxContext(sf, span.start, edit.offsets) : { reason: 'non-source', parent: null }; }
      catch (e) { syntax = { reason: 'syntax-context-failure', parent: null, exception: e.name }; }
      edit.context = syntax;
      // LEAN_BREAK=w1f-js (tests/w1f-module-units.mjs --break w1f-js): the route before the JavaScript module unit, an edit
      // outside every listed unit of a JavaScript file without JSDoc types left unassigned
      let ctor = null; // the constructor unit of an instance field the edit lies in (fieldConstructor)
      let readers = []; // the listed units reaching the private member the edit lies in (privateReaders)
      const untyped = broken('w1f-js') && /\.[cm]?jsx?$/.test(file.file) && !/@(?:type|param|returns?|typedef)\s*\{/.test(sf?.text ?? '');
      // Order: a parser exception (no tree on that side), a diagnostic inside the edit (its own syntax is not trustworthy,
      // nor a unit listed over it), a listed unit (the checker reads it, whatever the path's class or language), an edit
      // outside every unit of an untyped JavaScript file, the artifact class of a file with no touched unit, the named
      // syntactic context.
      // A diagnostic inside the edited span: this edit's own syntax is not trustworthy.
      const starts = sf?.getLineStarts(), from = edit.offsets?.start ?? starts?.[span.start - 1], to = edit.offsets?.end ?? starts?.[span.start] ?? sf?.text.length;
      const local = (file.parseDiagnostics?.[side] ?? []).filter(d => d.start < to && from < d.start + Math.max(1, d.length));
      if (local.length) edit.diagnostics = local.map(d => d.code);
      if (file.parseFailures?.[side]) edit.primary = { kind: 'unassigned', reason: 'parse-failure', side };
      else if (local.length) edit.primary = { kind: 'unassigned', reason: 'parse-failure', codes: edit.diagnostics, side };
      // An edit that changes no compiled token (only comments and blank lines, none of them read by the compiler) is
      // intake: unassigned, inert, no verdict owed. Decided before every language or class route, since a comment
      // changes nothing at run time whatever file holds it; one inside a listed unit still goes to its unit.
      else if (syntax.inert && !touched.length) edit.primary = { kind: 'unassigned', reason: syntax.reason, inert: true, side };
      else if (touched.length) {
        // Stable smallest-containing-unit choice; secondary links retain every touched unit. A listed unit owns its edit
        // whatever the file's language: a JavaScript unit is listed and, when untyped, refused by name (untyped-js).
        const primary = touched.slice().sort((a, b) => (a.stop - a.offset) - (b.stop - b.offset) || a.id.localeCompare(b.id))[0];
        edit.primary = { kind: 'unit', id: primary.id, file: file.file, unit: primary.name, side, start: primary.start, end: primary.end };
      } else if (untyped) edit.primary = { kind: 'unassigned', reason: 'untyped JavaScript file', context: syntax.reason, side }; // an edit outside every listed unit of an untyped JavaScript file
      else if (file.class !== 'source') edit.primary = { kind: 'artifact', reason: file.class, class: file.class };
      else if ((syntax.reason === 'type-only' || syntax.reason === 'directive comment') && !broken('w1f-types')) {
        // The types unit (common.mjs TYPES_UNIT): an edit outside every listed unit of text the compiler reads and the
        // emitted JavaScript does not carry (a type declaration, a type-only import or export, a directive comment) is
        // the types unit's: its reading is the emit of both sides (typed.mjs), PASS-typed when byte-equal. One per file.
        const lines = comps ? (manifest.sources.get(file.id)?.[side] ?? '').split('\n').length : sf.getLineAndCharacterOfPosition(Math.max(0, sf.text.length - 1)).line + 1; // (lane hs-components) a component's whole lines
        const link = { id: id([file.id, TYPES_UNIT]), file: file.file, unit: TYPES_UNIT, side, start: 1, end: lines };
        edit.links = [link];
        edit.primary = { kind: 'unit', id: link.id, file: file.file, unit: TYPES_UNIT, side, start: 1, end: lines };
      } else if (syntax.reason !== 'type-only' && evaluated(sf, from, to) && !broken('w1f-module')) { // LEAN_BREAK=w1f-module (tests/w1f-module-units.mjs): the module unit's route removed
        // The module unit (common.mjs MODULE_UNIT): an edit outside every listed unit whose every compiled token is code the
        // module's evaluation runs (outside every function's parameters and body and every class's members, not a type)
        // is the module unit's, whatever narrower context names it (an object literal built at load, an exports write):
        // the two evaluations are compared in init order. One unit per file, the same on both sides; a file present on
        // one side only gives it that side alone, as a function present on one side is (the head's: NEW, a candidate-only
        // evaluation; the parent's: removed). An edit inside a function no listed unit holds keeps its context.
        const lines = comps ? (manifest.sources.get(file.id)?.[side] ?? '').split('\n').length : sf.getLineAndCharacterOfPosition(Math.max(0, sf.text.length - 1)).line + 1; // (lane hs-components) a component's whole lines // the line of the last character
        const link = { id: id([file.id, MODULE_UNIT]), file: file.file, unit: MODULE_UNIT, side, start: 1, end: lines };
        edit.links = [link];
        edit.primary = { kind: 'unit', id: link.id, file: file.file, unit: MODULE_UNIT, side, start: 1, end: lines };
      } else if (DEFERRED_CLASSES.includes(syntax.reason) && (syntax.reason === 'class field' || !broken('edits-field-inner')) && (ctor = fieldConstructor(sf, from, to, file.units[side], (cls) => implicitCtor(file, side, sf, cls), readings[side === 'old' ? 'new' : 'old'])) && !broken('edits-field-ctor')) { // LEAN_BREAK=edits-field-ctor (tests/hs-edits-outside.mjs): the deferred unit's, as before
        // A field's initialiser runs at construction (a base class's before its constructor's body, a derived class's
        // after super()): an edit of an instance field holding no function is its class's constructor unit's, whose
        // run constructs the object and compares it whole. pr.mjs reads the constructor unit's own change by its hunks
        // (the body's and the fields'), so a field whose emit is unchanged is PASS-typed with it. (fieldConstructor)
        // (lane hs-edits-outside2) Asked for every deferred class, not only `class field`: an edit in an object literal, a
        // call or a statement inside an arrow-function field (a method written as a field) lies inside the field all the
        // same, and runs only through the object its constructor builds. LEAN_BREAK=edits-field-inner: `class field` only.
        edit.links = [{ id: ctor.id, file: file.file, unit: ctor.name, side, start: ctor.start, end: ctor.end }];
        edit.primary = { kind: 'unit', id: ctor.id, file: file.file, unit: ctor.name, side, start: ctor.start, end: ctor.end, field: true };
      } else if (DEFERRED_CLASSES.includes(syntax.reason) && (readers = privateReaders(sf, from, to, file.units[side])).length) {
        // (lane hs-edits-outside2) A private method or accessor (`#m`) is no unit (no code outside its class can call
        // it); it runs only through the listed units of its class that reach it (`this.#m()`, directly or through other
        // private members). Its edit is theirs: the first one's to read, every one linked. pr.mjs reads such a unit by
        // its own hunks (`field`: the edits routed to it from outside its text), and lane B runs it on both sides'
        // modules, so a run through the private member compares it. (privateReaders) LEAN_BREAK=edits-private-readers
        edit.links = readers.map((u) => ({ id: u.id, file: file.file, unit: u.name, side, start: u.start, end: u.end }));
        edit.primary = { kind: 'unit', id: readers[0].id, file: file.file, unit: readers[0].name, side, start: readers[0].start, end: readers[0].end, field: true, privateMember: true };
      } else if (DEFERRED_CLASSES.includes(syntax.reason) && !broken('edits-deferred')) { // LEAN_BREAK=edits-deferred (tests/hs-edits-outside.mjs): unassigned, as before
        // The deferred unit (DEFERRED_UNIT): an edit outside every listed unit whose code the module's evaluation leaves
        // to a later call (a class field, a member of an object literal inside a function no listed unit holds, a
        // top-level statement with such a token) is the deferred unit's: its one reading is the typed reading of its own
        // hunks (pr.mjs: PASS-typed when the head with them put back emits byte-equal JavaScript in every file its types
        // reach, else ASK under its class). One per file; the edit keeps its class (`deferred`).
        const lines = comps ? (manifest.sources.get(file.id)?.[side] ?? '').split('\n').length : sf.getLineAndCharacterOfPosition(Math.max(0, sf.text.length - 1)).line + 1; // a component's whole lines (lane hs-components)
        const link = { id: id([file.id, DEFERRED_UNIT]), file: file.file, unit: DEFERRED_UNIT, side, start: 1, end: lines };
        edit.links = [link];
        edit.primary = { kind: 'unit', id: link.id, file: file.file, unit: DEFERRED_UNIT, side, start: 1, end: lines, deferred: syntax.reason };
      } else edit.primary = { kind: 'unassigned', reason: syntax.reason, parent: syntax.parent, side };
    }
  }
  manifest.reconciliation = reconcileEdits(manifest);
  return manifest;
}

/**
 * The deferred unit: the edits of a file outside every listed unit that are neither type-only nor run by the module's
 * evaluation (their tokens run only when a function or a class member runs), read as one unit named DEFERRED_UNIT (a
 * name no declaration can take). design/hs-edits-outside.md.
 */
export const DEFERRED_UNIT = '(deferred)';
// The constructor unit (common.mjs classMethodUnits `C.constructor`, listed on this side) that runs the instance field
// holding [start, end): a field of a named class, not static (a static field runs at the class's evaluation) and with no
// decorator (a decorator runs there too). A function-valued field (a method written as a field) is the constructor's as
// well: the object constructed holds the function, and lane B drives every function a unit hands out (exec/run.mjs
// drives; one it cannot drive makes the row ASK callback-undriven, never a PASS: design/callbacks.md). Null otherwise.
function fieldConstructor(sf, start, end, units, implicit = null, other = null) {
  const text = sf.text.slice(start, end);
  start += text.length - text.trimStart().length; end -= text.length - text.trimEnd().length; // the edit's own text, its line's blank space aside
  let field = null;
  const walk = (n) => { if (n.getStart(sf) <= start && end <= n.end) { if (ts.isPropertyDeclaration(n)) field = n; ts.forEachChild(n, walk); } };
  ts.forEachChild(sf, walk);
  const cls = field?.parent;
  if (!field || !cls || !ts.isClassDeclaration(cls) || !cls.name) return null;
  if (field.modifiers?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword)) return null;
  // (lane q-outside, design/decorated-field-init.md) a decorated field's decorator, name and type run at the class's
  // definition (edits-decorated-load), its initializer at construction: an edit inside the initializer is the
  // constructor's. LEAN_BREAK=decorated-field-init: a decorated field is never the constructor's, as before
  if (field.modifiers?.some((m) => m.kind === ts.SyntaxKind.Decorator) && (broken('decorated-field-init') || !field.initializer || !sameDecoration(field, sf, other))) return null;
  return units.find((u) => u.name === `${cls.name.text}.constructor`) ?? implicit?.(cls) ?? null;
}
// (lane q-outside, design/implicit-constructor.md) the ledger's unit of a class's implicit constructor (common.mjs
// implicitConstructorUnit): the class's lines, no span of its own (no edit touches it: only fieldConstructor names it)
function implicitCtor(file, side, sf, cls) {
  const u = implicitConstructorUnit(cls);
  if (!u) return null;
  const line = (p) => sf.getLineAndCharacterOfPosition(p).line + 1;
  return { name: u.name, side, file: file.file, start: line(cls.getStart(sf)), end: line(cls.getEnd()), offset: -1, stop: -1, id: id([file.id, side, u.name, cls.pos, cls.end, 'implicit']), implicit: true };
}
// (lane q-outside) the field's decoration is not this edit's: the other side holds the field (same class, same name)
// with the same text but for its initializer; or it holds no such field (an added field, an added file) and no
// decorator of it shares a line with its initializer, so its decorators are edits of their own lines (the module's)
function sameDecoration(field, sf, other) {
  if (!field.name || !field.parent?.name) return false;
  const head = (f, s) => s.text.slice(f.getStart(s), f.initializer ? f.initializer.getStart(s) : f.end).replace(/\s+/g, ' ').trim();
  const cls = other?.statements.find((st) => ts.isClassDeclaration(st) && st.name?.text === field.parent.name.text);
  const twin = cls?.members.find((m) => ts.isPropertyDeclaration(m) && m.name && m.name.getText(other) === field.name.getText(sf));
  if (twin) return !!twin.initializer && head(twin, other) === head(field, sf);
  const line = (p) => sf.getLineAndCharacterOfPosition(p).line;
  return (field.modifiers ?? []).filter((m) => m.kind === ts.SyntaxKind.Decorator).every((d) => line(d.end) < line(field.initializer.getStart(sf)));
}
// The listed units of this side reaching the private method or accessor (a `#name` member of a named class) that holds
// [start, end): a member of the class whose text names `#name`, or names another private member that does, transitively.
// In source order. Empty when the edit is in no such member, or no listed unit reaches it.
function privateReaders(sf, start, end, units) {
  if (broken('edits-private-readers')) return [];

  const text = sf.text.slice(start, end);
  start += text.length - text.trimStart().length; end -= text.length - text.trimEnd().length;
  let member = null;
  const walk = (n) => { if (n.getStart(sf) <= start && end <= n.end) { if ((ts.isMethodDeclaration(n) || ts.isGetAccessorDeclaration(n) || ts.isSetAccessorDeclaration(n)) && n.name && ts.isPrivateIdentifier(n.name) && n.body) member = n; ts.forEachChild(n, walk); } };
  ts.forEachChild(sf, walk);
  const cls = member?.parent;
  if (!member || !cls || !ts.isClassDeclaration(cls) || !cls.name) return [];
  const names = (n, out = new Set()) => { if (ts.isPrivateIdentifier(n) && !(n.parent && n.parent.name === n && ts.isClassElement(n.parent))) out.add(n.text); ts.forEachChild(n, (c) => { names(c, out); }); return out; }; // a callback returning a value would stop forEachChild
  // the private members reaching `member`: those whose own text names one already reaching it
  const privates = cls.members.filter((m) => m.name && ts.isPrivateIdentifier(m.name) && m !== member && (ts.isMethodDeclaration(m) || ts.isGetAccessorDeclaration(m) || ts.isSetAccessorDeclaration(m)) && m.body);
  const reach = new Set([member.name.text]);
  for (let grew = true; grew;) { grew = false; for (const m of privates) if (!reach.has(m.name.text) && [...names(m)].some((x) => reach.has(x))) { reach.add(m.name.text); grew = true; } }
  const inClass = (u) => u.offset >= cls.getStart(sf) && u.stop <= cls.end;
  const nodeAt = (u) => { let found = null; const w = (n) => { if (found) return; if (n.getStart(sf) === u.offset && n.end === u.stop) found = n; else if (n.getStart(sf) <= u.offset && u.stop <= n.end) ts.forEachChild(n, w); }; w(cls); return found; };
  return units.filter(inClass).map((u) => [u, nodeAt(u)]).filter(([, n]) => n && [...names(n)].some((x) => reach.has(x))).map(([u]) => u).sort((a, b) => a.offset - b.offset);
}
// the syntactic classes (syntaxContext) whose edits go to the deferred unit
const DEFERRED_CLASSES = ['class field', 'object-literal member', 'module-level statement', 'exported property assignment'];

// A unit's own text change, for the units the ledger alone makes (the module, types and deferred units): the head's text
// with every hunk that holds an edit routed to the unit put back to the parent's lines. A hunk shared with another unit
// is put back whole, so the text undoes at least the unit's own edits (a reading of it decides the hunks together).
// Read off the ledger's own hunks of `rel` (git diff -U0); null when the hunks do not reproduce the parent (every hunk
// put back must give the parent's text exactly) or the unit has no hunk. LEAN_BREAK=edits-own-hunks: null (no own text).
export function ownHunksText(manifest, rel, unit, parentText, headText) {
  if (broken('edits-own-hunks') || parentText == null || headText == null) return null;
  const file = manifest.files.find((f) => f.file === rel);
  if (!file?.hunks?.length) return null;
  const mine = new Set(manifest.edits.filter((e) => e.fileId === file.id && e.primary?.kind === 'unit' && e.primary.unit === unit && e.hunkId).map((e) => e.hunkId));
  if (!mine.size) return null;
  const putBack = (hunks) => {
    const o = parentText.split('\n'), n = headText.split('\n');
    // bottom to top, so a hunk's lines are where git counted them; -U0: a side with no line names the line before it
    for (const h of [...hunks].sort((a, b) => b.new.start - a.new.start)) {
      const at = h.new.count === 0 ? h.new.start : h.new.start - 1, from = h.old.count === 0 ? h.old.start : h.old.start - 1;
      n.splice(at, h.new.count, ...o.slice(from, from + h.old.count));
    }
    return n.join('\n');
  };
  if (putBack(file.hunks) !== parentText) return null;
  return putBack(file.hunks.filter((h) => mine.has(h.id)));
}

// The parsed tree's own reading of a file: the span of every token it compiled, and the span of every comment the
// compiler or the runtime reads (a pragma such as `/// <reference>` or `@jsx`, a `@ts-` directive, the JSDoc of a
// JavaScript file, whose types are its type system, and a shebang). Everything else is trivia: comments and blank space.
// Read from the tree, never from a scanner started at a line: a line inside a block comment is still comment, and a
// line of a template literal that starts with `//` is still the literal's text.
const readings = new WeakMap();
function treeReading(sf) {
  let r = readings.get(sf);
  if (r) return r;
  const tokens = [], directives = [];
  const js = /\.[cm]?jsx?$/i.test(sf.fileName);
  // each token carries whether the module's evaluation leaves it to a later call: a token of a function's parameters or
  // body, or of a class's members, runs only when the function is called or the class constructed
  const stack = [[sf, false]]; // an explicit stack: a 10,000-term expression must not exhaust the call stack
  const within = (c, list) => !!list && c.pos >= list.pos && c.end <= list.end;
  // (lane hs-edits-outside2) a class's own flag, for its members' decorators: a decorator, and the name and type of the
  // member it decorates, are evaluated when the class is defined (`__decorate([Column({...}), __metadata('design:type',
  // String)], C.prototype, 'name')`, a parameter's `__param(0, Inject(X))`), so they are the evaluation's when the class
  // is; the member's initializer (construction), body and parameters (a call) are left to later as before.
  // LEAN_BREAK=edits-decorated-load: every token of a class member is left to a later call, as before
  const classFlag = new Map(), decorated = (n) => !!n.modifiers?.some((m) => m.kind === ts.SyntaxKind.Decorator);
  const decorationOf = (n) => { // the class whose definition evaluates n (a decorated member, or a parameter's decorator), else null
    if (broken('edits-decorated-load') || !n.parent) return null;
    if (ts.isClassElement(n) && decorated(n) && classFlag.has(n.parent)) return n.parent;
    if (ts.isDecorator(n) && ts.isParameter(n.parent) && n.parent.parent && ts.isClassElement(n.parent.parent) && classFlag.has(n.parent.parent.parent)) return n.parent.parent.parent;
    return null;
  };
  // (lane p-silent, design/static-field-load.md) a static field's initializer and a static block run when the class is
  // defined (`static description = '...'`), so they are the evaluation's when the class is; a function they hold runs
  // later as before (its body is deferred by the function rule). LEAN_BREAK=static-field-load: every token of a class
  // member is left to a later call, as before
  const staticOwner = (n) => (!broken('static-field-load') && n.parent && classFlag.has(n.parent) && (ts.isClassStaticBlockDeclaration(n) || (ts.isPropertyDeclaration(n) && n.modifiers?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword))) ? n.parent : null);
  while (stack.length) {
    let [n, deferred] = stack.pop();
    if (n.kind >= ts.SyntaxKind.FirstJSDocNode && n.kind <= ts.SyntaxKind.LastJSDocNode) { if (js) directives.push([n.pos, n.end]); continue; }
    const decorated = decorationOf(n), owner = decorated ?? staticOwner(n);
    if (owner) deferred = classFlag.get(owner);
    const children = n.getChildren(sf);
    if (!children.length) { const start = n.kind === ts.SyntaxKind.JsxText ? n.pos : n.getStart(sf); if (n.end > start) tokens.push([start, n.end, deferred]); continue; } // JSX text is text the page shows, its blank space included
    const fn = ts.isFunctionLike(n) && n.body && !invokedWhereWritten(n) ? n : null, cls = ts.isClassLike(n) ? n : null;
    if (cls) classFlag.set(n, deferred);
    const init = decorated && ts.isClassElement(n) ? n.initializer : null;
    for (const c of children) stack.push([c, deferred || (fn && (c === fn.body || within(c, fn.parameters))) || (cls && within(c, cls.members)) || (!!init && c === init)]);
  }
  for (const v of sf.pragmas?.values() ?? []) for (const p of [v].flat()) if (p?.range) directives.push([p.range.pos, p.range.end]);
  for (const d of sf.commentDirectives ?? []) directives.push([d.range.pos, d.range.end]);
  const shebang = ts.getShebang(sf.text);
  if (shebang) directives.push([0, shebang.length]);
  tokens.sort((a, b) => a[0] - b[0]);
  r = { tokens, directives };
  readings.set(sf, r);
  return r;
}
// (lane hs-edits-outside2) a function expression called where it is written (`(function (E) {...})(E || (E = {}))`, the
// emit of an enum or a namespace; `(async () => {...})()`; `(function () {...}).call(this)`): its body runs when the
// code around it runs, at the module's evaluation for one at module level, so its tokens are not left to a later call
// (an async body past its first await runs on the evaluation's own jobs; the module unit's reach marks say whether
// a run completed the changed statement: design/hs-reach-honest.md). A generator's body runs only when iterated.
// LEAN_BREAK=edits-iife-load: every function body is left to a later call, as before
function invokedWhereWritten(fn) {
  if (broken('edits-iife-load') || !(ts.isFunctionExpression(fn) || ts.isArrowFunction(fn)) || fn.asteriskToken) return false;
  let e = fn;
  while (ts.isParenthesizedExpression(e.parent)) e = e.parent;
  const p = e.parent;
  if (ts.isCallExpression(p) && p.expression === e) return true;
  return ts.isPropertyAccessExpression(p) && p.expression === e && (p.name.text === 'call' || p.name.text === 'apply') && ts.isCallExpression(p.parent) && p.parent.expression === p;
}
// whether every compiled token in [start, end) is code the module's evaluation runs (and there is one)
function evaluated(sf, start, end) {
  const { tokens } = treeReading(sf);
  let lo = 0, hi = tokens.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (tokens[mid][1] <= start) lo = mid + 1; else hi = mid; }
  let any = false;
  for (let i = lo; i < tokens.length && tokens[i][0] < end; i++) { if (tokens[i][2]) return false; any = true; }
  return any;
}
const meets = (ranges, start, end) => ranges.some(([a, b]) => a < end && start < b);
// whether a token meets [start, end): the first token ending after `start` (tokens never overlap, so ends rise with starts)
function tokenIn(tokens, start, end) {
  let lo = 0, hi = tokens.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (tokens[mid][1] <= start) lo = mid + 1; else hi = mid; }
  return lo < tokens.length && tokens[lo][0] < end;
}

function syntaxContext(sf, line, offsets) {
  const starts = sf.getLineStarts(), start = offsets?.start ?? starts[line - 1] ?? sf.text.length, end = offsets?.end ?? starts[line] ?? sf.text.length;
  const reading = treeReading(sf);
  // No compiled token in the span: the edit changes only comments and blank space. It is inert (no behaviour to check)
  // unless a comment in it is one the compiler or the runtime reads.
  if (!tokenIn(reading.tokens, start, end)) {
    if (meets(reading.directives, start, end)) return { reason: 'directive comment', parent: 'SourceFile' };
    return { reason: sf.text.slice(start, end).trim() ? 'comment' : 'whitespace', parent: 'SourceFile', inert: true };
  }
  const candidates = [];
  // An explicit stack: a 10,000-term expression must not exhaust the call stack.
  const stack = [];
  ts.forEachChild(sf, c => { stack.push(c); });
  const visit = n => {
    if (n.end <= start || n.getStart(sf) >= end) return;
    if (n.parent && ts.isObjectLiteralExpression(n.parent) && (ts.isMethodDeclaration(n) || ts.isPropertyAssignment(n) || ts.isShorthandPropertyAssignment(n) || ts.isGetAccessorDeclaration(n) || ts.isSetAccessorDeclaration(n))) candidates.push({ reason: 'object-literal member', node: n, priority: 0 });
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && /^(?:module\.exports|exports)(?:\.|\[|$)/.test(n.left.getText(sf))) candidates.push({ reason: 'exported property assignment', node: n, priority: 1 });
    if (ts.isPropertyDeclaration(n)) candidates.push({ reason: 'class field', node: n, priority: 0 });
    if (ts.isTypeAliasDeclaration(n) || ts.isInterfaceDeclaration(n) || (ts.isImportDeclaration(n) && n.importClause?.isTypeOnly) || (ts.isExportDeclaration(n) && n.isTypeOnly)) candidates.push({ reason: 'type-only', node: n, priority: 0 });
    // (lane hs-edits-outside2) text the emit carries nothing of: a declaration with `declare` (a statement, a class
    // field; TypeScript emits `declare export default` as code), an abstract member, a function-like declaration with no body (an overload's signature, an abstract method, an ambient
    // function), an index signature, every statement of a declaration file. It wins over every other class (its node
    // holds no code); the types unit's typed reading still proves the erasure. LEAN_BREAK=edits-erased-forms: not type-only
    else if (!broken('edits-erased-forms') && (sf.isDeclarationFile || (!ts.isExportAssignment(n) && n.modifiers?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword)) || (!ts.isClassLike(n) && n.modifiers?.some((m) => m.kind === ts.SyntaxKind.AbstractKeyword)) || ts.isIndexSignatureDeclaration(n)
      || ((ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isConstructorDeclaration(n) || ts.isGetAccessorDeclaration(n) || ts.isSetAccessorDeclaration(n)) && !n.body && !ts.isObjectLiteralExpression(n.parent)))) candidates.push({ reason: 'type-only', node: n, priority: -1 });
    if (n.parent === sf) candidates.push({ reason: 'module-level statement', node: n, priority: 2 });
    ts.forEachChild(n, c => { stack.push(c); });
  };
  while (stack.length) visit(stack.pop());
  const c = candidates.sort((a, b) => a.priority - b.priority || (a.node.end - a.node.pos) - (b.node.end - b.node.pos))[0];
  return { reason: c?.reason ?? 'module-level statement', parent: c ? ts.SyntaxKind[c.node.parent.kind] : 'SourceFile', node: c ? ts.SyntaxKind[c.node.kind] : 'SourceFile' };
}

// (lane p-components, design/component-stylesheet.md) A changed line of a component's style block, decided by the two
// stylesheets the repository's compiler emits from the component (components.mjs componentStyles, compareStyles): a
// line that holds only a CSS comment or blank text is inert (`comment`); the same rules in the same order on both sides
// is PASS-proved (the page is styled the same: every selector, at-rule and declaration kept); else a WITNESS naming
// what the page's stylesheet gains, loses or changes (selector, property, both values). A side with no stylesheet
// (an added or deleted component), or one the compiler or its preprocessor cannot emit, keeps `component style` (ASK)
// with the reason. LEAN_BREAK=component-stylesheet: every style line `component style`, ASK.
function styleRoute(comps, lineText, side) {
  const ask = (why) => ({ kind: 'unassigned', reason: 'component style', ...(why ? { why } : {}), side });
  if (broken('component-stylesheet') || typeof comps?.stylesheet !== 'function') return ask();
  if (/^\s*(?:\/\*(?:(?!\*\/).)*\*\/\s*)*$/.test(lineText)) return { kind: 'unassigned', reason: lineText.trim() ? 'comment' : 'whitespace', inert: true, side };
  const a = comps.stylesheet('old'), b = comps.stylesheet('new');
  if (!a || !b) return ask();
  if (a.reason || b.reason) return ask((a.reason ?? b.reason) + (a.reason && b.reason ? '' : a.reason ? ' (the parent side)' : ' (the head side)'));
  const c = compareStyles(a.css, b.css);
  const by = `both sides compiled by ${b.compiler}`;
  if (c.same) return { kind: 'unassigned', reason: 'component style', verdict: 'PASS-proved', detail: `the compiled stylesheets hold the same ${c.rules} rule(s) in the same order (${by}): the page is styled the same`, side };
  const shown = c.delta.slice(0, 6).join('; ') + (c.delta.length > 6 ? `; and ${c.delta.length - 6} more` : '');
  return { kind: 'unassigned', reason: 'component style', verdict: 'WITNESS', detail: `the compiled stylesheet differs (${by}): ${shown}; every other rule the same`, style: c.delta, side };
}

// One ASK row per (file, hunk, route): a 3,000-line lockfile hunk is one row naming 3,000 edit identities, not 3,000 rows.
// Every edit identity stays on exactly one row, so the rows still reconcile to the ledger edit by edit. A row is named by
// its first edit identity: two groups of one hunk (same route, different context) never share a task identity.
export function ledgerRows(manifest) {
  const groups = new Map();
  for (const e of manifest.edits) {
    if (e.primary.kind === 'unit') continue;
    const key = JSON.stringify([e.file, e.primary.reason === 'built-output' && !broken('built-output') ? 'file' : e.hunkId ?? e.id, e.primary.kind, e.primary.reason, e.primary.context ?? null]); // (lane m-built-output) a built file's edits: one row
    const line = Math.max(1, e[e.side ?? 'new']?.start ?? 1);
    const g = groups.get(key);
    if (g) { g.editIds.push(e.id); g.lines = [Math.min(g.lines[0], line), Math.max(g.lines[1], line)]; continue; }
    // an inert group (comments and blank lines only) is an intake row with no verdict: nothing in it can behave differently
    groups.set(key, { file: e.file, unit: `(edits from ${e.id.slice(0, 12)} ${e.primary.kind}:${e.primary.reason})`, editIds: [e.id], lines: [line, line],
      verdict: e.primary.inert ? null : (e.primary.verdict ?? 'ASK'), ...(e.primary.inert ? { inert: true } : {}), decision: e.primary.kind, coverage: `${e.primary.kind}:${e.primary.reason}`,
      reason: e.primary.reason + (e.primary.context ? ` (${e.primary.context})` : '') + (e.primary.detail ? `: ${e.primary.detail}` : ''), context: e.context, ...(e.primary.why ? { why: e.primary.why } : {}), advice: [] });
  }
  return [...groups.values()];
}

export function ledgerMarkdown(manifest) {
  if (!manifest) return '';
  const escape = v => String(v ?? '').replace(/[|\r\n`]/g, ' ');
  const r = reconcileEdits(manifest);
  const lines = ['## Change ledger', '', `Edit reconciliation: ${r.expected.length} = ${r.unit.length} unit + ${r.artifact.length} artifact + ${r.unassigned.length} unassigned; identities ${r.complete ? 'complete' : 'INCOMPLETE'}.`, '', '| edit | file | kind | old span | new span | primary | secondary units |', '|---|---|---|---|---|---|---|'];
  for (const e of manifest.edits) lines.push(`| ${e.id} | ${escape(e.file)} | ${e.kind} | ${e.old ? `${e.old.start}+${e.old.count}` : ''} | ${e.new ? `${e.new.start}+${e.new.count}` : ''} | ${escape(e.primary.kind + ': ' + (e.primary.unit ?? e.primary.reason))} | ${e.links.map(u => escape(u.side + ':' + u.unit)).join(', ')} |`);
  for (const [cls, sets] of Object.entries(r.classes)) lines.push('', `${cls}: ${JSON.stringify(sets)}`);
  return lines.join('\n');
}
