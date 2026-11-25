// (lane m-merge-lean-import-bind, out/import-bind/import-bind.md) a changed import is reached only when what it binds is
// shown the same on both sides. rebindings(parent, candidate, roots): the local names whose top-level binding differs
// between the two versions of a file (an import's module path and imported name, a `require`, a local declaration, or
// absent; at least one side binding it by an import) and that a line the diff left unchanged uses, on either side; each
// with `same` (both relative paths resolve to the same file under each side's root, the same imported name, and that
// file's declaration exporting it has the same text on both sides), the import's line and the head's units that use the
// name. The module unit (run.mjs runModuleUnit) asks on one that is not the same: it compares a function value as a
// numbered handle and calls none, so nothing else compares what the name is bound to.
import fs from 'node:fs';
import path from 'node:path';
import { ts, topLevelFunctions } from '../common.mjs';
import { broken } from '../break.mjs';
import { COMPONENT_FILE } from '../components.mjs';
import { changedLines } from './search.mjs';

const kindOf = (file) => (/\.tsx$/.test(file) ? ts.ScriptKind.TSX : /\.jsx$/.test(file) ? ts.ScriptKind.JSX : /\.(m|c)?js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS);
const requireOf = (e) => {
  let member = null;
  if (e && ts.isPropertyAccessExpression(e)) { member = e.name.text; e = e.expression; }
  return e && ts.isCallExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'require' && e.arguments[0] && ts.isStringLiteralLike(e.arguments[0]) ? { spec: e.arguments[0].text, member } : null;
};
// (the type-only correction) an `import type`, a `type` specifier and a use in a type position bind and read no value at
// run time: left out. LEAN_BREAK=import-bind-type-only: counted, as in b801981b2f
let typeOnlyOut = true;
function sideOf(file, text, changed) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kindOf(file));
  const lineOf = (p) => sf.getLineAndCharacterOfPosition(p).line + 1;
  const binds = new Map(); // name -> { text, spec, imported, line, by: 'import' | 'local' }
  const put = (name, b) => binds.set(name, b);
  for (const st of sf.statements) {
    const line = lineOf(st.getStart(sf));
    if (ts.isImportDeclaration(st) && ts.isStringLiteralLike(st.moduleSpecifier)) {
      const spec = st.moduleSpecifier.text, c = st.importClause;
      if (c?.isTypeOnly && typeOnlyOut) continue; // `import type`: erased, binds no value the run reads
      if (c?.name) put(c.name.text, { text: `import default from ${spec}`, spec, imported: 'default', line, by: 'import' });
      if (c?.namedBindings && ts.isNamespaceImport(c.namedBindings)) put(c.namedBindings.name.text, { text: `import * from ${spec}`, spec, imported: '*', line, by: 'import' });
      if (c?.namedBindings && ts.isNamedImports(c.namedBindings)) for (const e of c.namedBindings.elements) { if (e.isTypeOnly && typeOnlyOut) continue; const imported = (e.propertyName ?? e.name).text; put(e.name.text, { text: `import ${imported} from ${spec}`, spec, imported, line, by: 'import' }); }
    } else if (ts.isImportEqualsDeclaration(st) && st.isTypeOnly && typeOnlyOut) {
      continue;
    } else if (ts.isImportEqualsDeclaration(st)) {
      put(st.name.text, { text: `import = ${st.moduleReference.getText(sf)}`, spec: null, imported: null, line, by: 'import' });
    } else if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        const r = requireOf(d.initializer);
        const names = ts.isIdentifier(d.name) ? [[d.name.text, r?.member ?? '*']] : (d.name.elements ?? []).filter((e) => e.name && ts.isIdentifier(e.name)).map((e) => [e.name.text, e.propertyName ? e.propertyName.getText(sf) : e.name.text]);
        for (const [name, imported] of names) put(name, r ? { text: `require ${imported} from ${r.spec}`, spec: r.spec, imported, line, by: 'import' } : { text: 'a local declaration', line, by: 'local' });
      }
    } else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isEnumDeclaration(st)) && st.name) put(st.name.text, { text: 'a local declaration', line, by: 'local' });
  }
  const uses = new Map(); // name -> lines that use it, outside the import that binds it
  const skip = (n) => n.parent && (ts.isImportSpecifier(n.parent) || ts.isImportClause(n.parent) || ts.isNamespaceImport(n.parent) || ts.isImportEqualsDeclaration(n.parent) || (ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) || (ts.isPropertyAssignment(n.parent) && n.parent.name === n) || (ts.isBindingElement(n.parent) && n.parent.propertyName === n));
  // a use in a type position (a type annotation, an interface, a type alias, an `implements` clause) reads no value
  const typePlace = (n) => typeOnlyOut && (ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n) || (ts.isHeritageClause(n) && n.token === ts.SyntaxKind.ImplementsKeyword));
  const walk = (n) => { if (typePlace(n)) return; if (ts.isIdentifier(n) && !skip(n)) { if (!uses.has(n.text)) uses.set(n.text, new Set()); uses.get(n.text).add(lineOf(n.getStart(sf))); } ts.forEachChild(n, walk); };
  walk(sf);
  const units = [...topLevelFunctions(sf).entries()].map(([name, u]) => ({ name, from: lineOf(u.node.getStart(sf)), to: lineOf(u.node.end) }));
  const unchangedUses = (name) => [...(uses.get(name) ?? [])].filter((L) => !changed.has(L) && !(binds.get(name)?.line === L));
  return { file, sf, binds, unchangedUses, units, changed };
}
const EXTS = ['', '.ts', '.tsx', '.mts', '.cts', '.d.ts', '.js', '.jsx', '.mjs', '.cjs'];
export function resolveRelative(from, spec) { // (m-merge-lean, design/import-binding.md) shared with import-binding.mjs
  if (!spec || !/^\.\.?(\/|$)/.test(spec)) return null; // a package or an alias path: not resolved here
  const base = path.resolve(path.dirname(from), spec), tries = [];
  for (const e of EXTS) tries.push(base + e);
  if (/\.(m|c)?js$/.test(base)) for (const e of ['.ts', '.tsx', '.mts', '.cts']) tries.push(base.replace(/\.(m|c)?js$/, e));
  for (const e of EXTS.slice(1)) tries.push(path.join(base, 'index' + e));
  return tries.find((f) => { try { return fs.statSync(f).isFile(); } catch { return false; } }) ?? null;
}
// the text of the top-level statement of `file` that exports `name` ('default' the default export), or null
function exportText(file, name) {
  let sf; try { sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, kindOf(file)); } catch { return null; }
  const exported = (st) => st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  const isDefault = (st) => st.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
  for (const st of sf.statements) {
    if (name === 'default' && (ts.isExportAssignment(st) || (exported(st) && isDefault(st)))) return st.getText(sf);
    if (!exported(st) || isDefault(st)) continue;
    if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isEnumDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) && st.name?.text === name) return st.getText(sf);
    if (ts.isVariableStatement(st) && st.declarationList.declarations.some((d) => ts.isIdentifier(d.name) && d.name.text === name)) return st.getText(sf);
  }
  return null; // a re-export, an `export { x }` list, or no such export: not shown the same here
}
// (lane m-hard-ask-budget-stops, design/import-bind.md) the moved function: one side declares a name in the file, the other
// imports it from a relative module. A declaration's text as lean compares an unchanged unit's (callees.mjs unitText: the
// printer's text without comments, every run of whitespace one space), its `export`/`export default` left out, so a local
// declaration and the same declaration exported elsewhere read alike. null when the file or the declaration is not found.
const declPrinter = ts.createPrinter({ removeComments: true, newLine: ts.NewLineKind.LineFeed });
const declText = (sf, st) => declPrinter.printNode(ts.EmitHint.Unspecified, st, sf).replace(/\s+/g, ' ').trim().replace(/^export (default )?/, '');
function declStatement(sf, name, exportedOnly) {
  const exported = (st) => st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  for (const st of sf.statements) {
    if (exportedOnly === true ? !exported(st) : exportedOnly === false ? exported(st) : false) continue;
    if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isEnumDeclaration(st)) && st.name?.text === name) return st;
    if (ts.isVariableStatement(st) && st.declarationList.declarations.length === 1 && ts.isIdentifier(st.declarationList.declarations[0].name) && st.declarationList.declarations[0].name.text === name) return st;
  }
  return null;
}
function declOf(sf, name, exportedOnly) { const st = declStatement(sf, name, exportedOnly); return st ? declText(sf, st) : null; }
// (m-hard-ask, design/import-bind.md, the lead's ruling (c) of 23 Nov) the free names of a moved declaration: equal text is
// not the same binding when the text reads a name of its module that binds to something else where it moved
const FREE_DEPTH = 3; // the levels of free names compared (a free name's own free names count one level more); past it: not the same
const isRelative = (spec) => /^\.\.?(\/|$)/.test(String(spec ?? ''));
function topBindings(sf) { // a module's top-level names: a local declaration, or an import (a relative path or a package)
  const m = new Map();
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && ts.isStringLiteralLike(st.moduleSpecifier)) {
      const c = st.importClause, spec = st.moduleSpecifier.text;
      if (!c || c.isTypeOnly) continue;
      if (c.name) m.set(c.name.text, { by: 'import', spec, imported: 'default' });
      if (c.namedBindings && ts.isNamespaceImport(c.namedBindings)) m.set(c.namedBindings.name.text, { by: 'import', spec, imported: '*' });
      if (c.namedBindings && ts.isNamedImports(c.namedBindings)) for (const e of c.namedBindings.elements) if (!e.isTypeOnly) m.set(e.name.text, { by: 'import', spec, imported: (e.propertyName ?? e.name).text });
    } else if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        const r = requireOf(d.initializer);
        if (ts.isIdentifier(d.name)) m.set(d.name.text, r ? { by: 'import', spec: r.spec, imported: r.member ?? '*' } : { by: 'local', st });
        else for (const e of d.name.elements ?? []) if (e.name && ts.isIdentifier(e.name)) m.set(e.name.text, { by: 'local', st });
      }
    } else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isEnumDeclaration(st)) && st.name) m.set(st.name.text, { by: 'local', st });
  }
  return m;
}
// the names of its module a statement reads in a value position, first use first; its own names, its parameters and the
// names it declares inside are left out (by name: an inner name that shadows a module name hides that name everywhere
// in the statement, a limit said in design/import-bind.md)
function freeNames(st, top) {
  const own = new Set(), used = [];
  const bind = (n) => { if (!n) return; if (ts.isIdentifier(n)) own.add(n.text); else if (ts.isObjectBindingPattern(n) || ts.isArrayBindingPattern(n)) for (const e of n.elements) if (!ts.isOmittedExpression(e)) bind(e.name); };
  const decl = (n) => {
    if (ts.isParameter(n) || ts.isVariableDeclaration(n) || ts.isBindingElement(n)) bind(n.name);
    if ((ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isClassDeclaration(n) || ts.isClassExpression(n) || ts.isEnumDeclaration(n)) && n.name) own.add(n.name.text);
    if (ts.isCatchClause(n) && n.variableDeclaration) bind(n.variableDeclaration.name);
    ts.forEachChild(n, decl);
  };
  decl(st);
  const walk = (n) => {
    if (ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) return;
    if (ts.isIdentifier(n)) {
      const p = n.parent;
      const named = p && ((ts.isPropertyAccessExpression(p) && p.name === n) || ((ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isGetAccessor(p) || ts.isSetAccessor(p)) && p.name === n) || ts.isQualifiedName(p));
      if (!named && !own.has(n.text) && top.has(n.text) && !used.includes(n.text)) used.push(n.text);
    }
    ts.forEachChild(n, walk);
  };
  walk(st);
  const self = new Set(st.name && ts.isIdentifier(st.name) ? [st.name.text] : ts.isVariableStatement(st) ? st.declarationList.declarations.filter((d) => ts.isIdentifier(d.name)).map((d) => d.name.text) : []); // its own name is no shadow
  return Object.defineProperty(used, 'shadows', { value: [...own].filter((n) => top.has(n) && !self.has(n)) }); // (the lead's ruling of 23 Nov) inner names that are also module names
}
const readSf = (f) => { try { return ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, kindOf(f)); } catch { return null; } };
// what a name binds, read for the comparison: a declaration (its file's text of it), a package's export, or nothing found
function boundTo(sf, b, name) {
  if (b.by === 'local') return { kind: 'decl', sf, st: b.st, text: declText(sf, b.st) };
  if (!isRelative(b.spec)) return { kind: 'package', key: `${b.spec}#${b.imported}` };
  const f = resolveRelative(sf.fileName, b.spec), sf2 = f ? readSf(f) : null;
  const st = sf2 && b.imported !== '*' && b.imported !== 'default' ? declStatement(sf2, b.imported, true) : null;
  return st ? { kind: 'decl', sf: sf2, st, text: declText(sf2, st) } : { kind: 'none', why: !f ? 'a path not resolved to a file of the side' : `no exported declaration ${b.imported === '*' ? 'for a namespace' : b.imported}` };
}
// every free name the two statements read binds the same on both sides; the first that does not is named
function freeSame(a, b, depth = 0) {
  const ta = topBindings(a.sf), tb = topBindings(b.sf), fa = freeNames(a.st, ta), fb = freeNames(b.st, tb);
  // (the lead's ruling of 23 Nov) a name declared inside that its module also binds: read by name, it hides the module's
  // name in the whole statement, so the comparison cannot tell which one a use reads: not the same. LEAN_BREAK=import-bind-shadow: as before
  const sh = broken('import-bind-shadow') ? [] : [...new Set([...fa.shadows, ...fb.shadows])];
  if (sh.length) return { same: false, why: `moved: it declares ${sh[0]} inside, a name its module also binds (names are read by name, not by scope): not compared` };
  for (const n of [...new Set([...fa, ...fb])]) {
    const x = ta.get(n), y = tb.get(n);
    if (!x || !y) return { same: false, why: `moved: it reads ${n}, which ${!x ? 'the file it moved from' : 'the module it moved to'} does not bind` };
    if (depth + 1 > FREE_DEPTH) return { same: false, why: `moved: its free names nest past ${FREE_DEPTH} levels (at ${n}): not compared` };
    const u = boundTo(a.sf, x, n), v = boundTo(b.sf, y, n);
    if (u.kind === 'package' || v.kind === 'package') { if (u.kind === v.kind && u.key === v.key) continue; return { same: false, why: `moved: it reads ${n}, which binds another thing where it moved` }; }
    if (u.kind !== 'decl' || v.kind !== 'decl') return { same: false, why: `moved: it reads ${n}, whose binding is not found on one side (${u.why ?? v.why})` };
    if (!broken('bound-definition') && (!immediateBinding(u.st) || !immediateBinding(v.st))) return { same: false, why: `moved: ${n} has no immutable or directly declared value` };
    if (u.text !== v.text) return { same: false, why: `moved: it reads ${n}, which binds another declaration where it moved` };
    const r = freeSame({ sf: u.sf, st: u.st }, { sf: v.sf, st: v.st }, depth + 1);
    if (!r.same) return r;
  }
  return { same: true };
}
function constantValue(st) {
  if (!st || !ts.isVariableStatement(st) || !(st.declarationList.flags & ts.NodeFlags.Const) || st.declarationList.declarations.length !== 1) return null;
  return st.declarationList.declarations[0].initializer ?? null;
}
function immediateBinding(st) {
  if (ts.isFunctionDeclaration(st)) return !!st.body;
  const v = constantValue(st);
  return v && (ts.isArrowFunction(v) || ts.isFunctionExpression(v) || ts.isStringLiteral(v) || ts.isNumericLiteral(v) ||
    [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(v.kind));
}
function movedText(localSf, name, importer, spec, imported) {
  if (imported !== name) return { same: false, why: 'moved under another name' };
  const f = resolveRelative(importer, spec);
  if (!f) return { same: false, why: 'a path not resolved to a file of the side' };
  let sf; try { sf = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, kindOf(f)); } catch { return { same: false, why: 'the imported file not read' }; }
  const sa = declStatement(localSf, name, false), sb = declStatement(sf, name, true);
  const a = sa ? declText(localSf, sa) : null, b = sb ? declText(sf, sb) : null;
  if (a === null || b === null) return { same: false, why: 'its declaration not found on one side' };
  if (!broken('bound-definition') && (!immediateBinding(sa) || !immediateBinding(sb) || sb.modifiers?.some(m => m.kind === ts.SyntaxKind.DefaultKeyword)))
    return { same: false, why: 'moved: mutable, initialized by computation, or a different export channel' };
  if (a !== b) return { same: false, why: 'moved, its declaration text changed' };
  if (broken('import-bind-free')) return { same: true, why: 'moved: the same declaration text in the imported file' }; // (m-hard-ask) LEAN_BREAK=import-bind-free: the text alone, as before
  const free = freeSame({ sf: localSf, st: sa }, { sf, st: sb });
  return free.same ? { same: true, why: 'moved: the same declaration text in the imported file, and every name of its module it reads binds the same' } : free;
}
// Trace a named binding through the files the sandbox actually loaded. Keep a
// small, closed dependency graph. Missing or ambiguous evidence leaves the ASK.
function definition(side, binding, name, loaded) {
  if (!binding || binding.by === 'import' && (!binding.imported || ['*', 'default'].includes(binding.imported))) return null;
  const seen = new Map();
  let budget = 64;
  function read(file) {
    if (!file || !/\.[cm]?[jt]sx?$/.test(file) || /\.d\.[cm]?ts$/.test(file)) return null;
    if (seen.has(file)) return seen.get(file);
    if (seen.size >= 12 || fs.statSync(file).size > 262144) return null;
    const sf = readSf(file);
    const parsed = sf && !sf.parseDiagnostics.length ? sf : null;
    seen.set(file, parsed);
    return parsed;
  }
  const literal = e => e && (ts.isStringLiteral(e) || ts.isNumericLiteral(e) || [ts.SyntaxKind.TrueKeyword,ts.SyntaxKind.FalseKeyword,ts.SyntaxKind.NullKeyword].includes(e.kind));
  const edge = (file,spec) => loaded?.get(path.resolve(file) + '\0' + spec);
  function lookup(file, key, exported, depth) {
    if (--budget < 0 || depth > FREE_DEPTH + 1 || key === 'default') return null;
    const sf = read(file);
    if (!sf) return null;
    let result = null;
    for (const st of sf.statements) {
      if (ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st) || ts.isEmptyStatement(st)) continue;
      if (ts.isExportDeclaration(st)) {
        if (st.isTypeOnly) continue;
        if (!st.moduleSpecifier || !ts.isStringLiteral(st.moduleSpecifier) || !st.exportClause || !ts.isNamedExports(st.exportClause)) return null;
        const es = st.exportClause.elements.filter(e => !e.isTypeOnly);
        // A forwarding module contributes no extra initializers or side imports.
        if (sf.statements.filter(x=>!ts.isInterfaceDeclaration(x) && !ts.isTypeAliasDeclaration(x)).length !== 1) return null;
        const e = es.find(x=>x.name.text === key);
        return exported && e ? lookup(edge(file,st.moduleSpecifier.text),(e.propertyName ?? e.name).text,true,depth+1) : null;
      }
      if (ts.isImportDeclaration(st)) {
        if (st.importClause?.isTypeOnly) continue;
        const list = st.importClause?.namedBindings;
        if (!ts.isStringLiteral(st.moduleSpecifier) || st.importClause?.name || !list || !ts.isNamedImports(list)) return null;
        // Every runtime import here must come from a passive, inspectable module.
        for (const el of list.elements) {
          if (el.isTypeOnly) continue;
          const dep = lookup(edge(file,st.moduleSpecifier.text),(el.propertyName ?? el.name).text,true,depth+1);
          if (!dep) return null;
          if (!exported && el.name.text === key) result = dep;
        }
        continue;
      }
      const variable = ts.isVariableStatement(st) && (st.declarationList.flags & ts.NodeFlags.Const) && st.declarationList.declarations.length === 1 ? st.declarationList.declarations[0] : null;
      if (variable) {
        if (!ts.isIdentifier(variable.name) || !variable.initializer ||
            !(literal(variable.initializer) || ts.isArrowFunction(variable.initializer))) return null;
      } else if (!ts.isFunctionDeclaration(st) || !st.body || !st.name) return null;
      if ((variable?.name ?? st.name).text !== key) continue;
      if (result || st.modifiers?.some(m=>m.kind === ts.SyntaxKind.DefaultKeyword) || (exported && !st.modifiers?.some(m=>m.kind === ts.SyntaxKind.ExportKeyword))) return null;
      if (variable && literal(variable.initializer)) {
        result = { text: variable.initializer.getText(sf), reads: [] };
        continue;
      }
      const fn = variable ? variable.initializer : st;
      const params = new Set();
      for (const p of fn.parameters) {
        if (!ts.isIdentifier(p.name) || p.initializer || p.modifiers) return null;
        params.add(p.name.text);
      }
      let ok = true;
      const free = new Set();
      function walk(node) {
        if (!ok || ts.isTypeNode(node)) return;
        if (ts.isFunctionLike(node) || ts.isClassLike(node) || ts.isVariableDeclaration(node) || ts.isMetaProperty(node) ||
            [ts.SyntaxKind.ThisKeyword,ts.SyntaxKind.SuperKeyword,ts.SyntaxKind.ImportKeyword].includes(node.kind)) { ok=false; return; }
        if (ts.isIdentifier(node) && !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) && !params.has(node.text)) free.add(node.text);
        ts.forEachChild(node,walk);
      }
      walk(fn.body);
      if (!ok) return null;
      // Print the declaration too: a const arrow gets its observable name from it.
      const text = declPrinter.printNode(ts.EmitHint.Unspecified, st, sf).replace(/^export\s+/, '');
      result = { text, file, key, reads: [] };
      for (const n of free) {
        const dep = lookup(file,n,false,depth+1);
        if (!dep) return null;
        result.reads.push([n, dep]);
      }
    }
    return result;
  }
  const value = binding.by === 'local' ? lookup(side.file,name,false,0) : lookup(edge(side.file,binding.spec),binding.imported,true,0);
  if (!value) return null;
  const outgoing = new Map();
  for (const [request, target] of loaded ?? []) {
    if (!target) continue;
    const from = request.slice(0, request.indexOf('\0'));
    if (!outgoing.has(from)) outgoing.set(from, []);
    outgoing.get(from).push(target);
  }
  const live = new Set([side.file]);
  for (const file of live) {
    for (const target of outgoing.get(file) ?? []) live.add(target);
  }
  function stillDeclared(file, key) {
    if (!live.has(file)) return false;
    const sf = read(file);
    return !sf || !!declStatement(sf, key, null);
  }
  return { value, stillDeclared };
}

// Two same-text functions can be distinct objects. Preserve the aliasing of the
// captured functions, and distinguish a relocation from two live declarations.
function sameDefinitions(parent, candidate, roots) {
  if (!parent || !candidate) return false;
  const forward = new Map(), reverse = new Map();
  function match(a, b) {
    if (a.text !== b.text || a.reads.length !== b.reads.length) return false;
    if (a.file || b.file) {
      if (!a.file || !b.file || a.key !== b.key) return false;
      const left = a.file + '\0' + a.key, right = b.file + '\0' + b.key;
      if ((forward.has(left) && forward.get(left) !== right) || (reverse.has(right) && reverse.get(right) !== left)) return false;
      forward.set(left, right);
      reverse.set(right, left);
      const oldPath = path.relative(roots.parent, a.file), newPath = path.relative(roots.candidate, b.file);
      if (oldPath !== newPath && (parent.stillDeclared(path.resolve(roots.parent, newPath), b.key) ||
          candidate.stillDeclared(path.resolve(roots.candidate, oldPath), a.key))) return false;
    }
    return a.reads.every(([name, dep], i) => name === b.reads[i][0] && match(dep, b.reads[i][1]));
  }
  return match(parent.value, candidate.value);
}

export function rebindings(parent, candidate, roots, loaded = {}) {
  typeOnlyOut = !broken('import-bind-type-only');
  const pt = fs.readFileSync(parent, 'utf8'), ct = fs.readFileSync(candidate, 'utf8');
  const ch = changedLines(pt, ct);
  const P = sideOf(parent, pt, ch.parent), C = sideOf(candidate, ct, ch.candidate);
  const out = [];
  for (const name of new Set([...P.binds.keys(), ...C.binds.keys()])) {
    const pb = P.binds.get(name), cb = C.binds.get(name);
    const ptx = pb?.text ?? 'nothing', ctx = cb?.text ?? 'nothing';
    if (ptx === ctx || (pb?.by !== 'import' && cb?.by !== 'import')) continue;
    const usedP = P.unchangedUses(name), usedC = C.unchangedUses(name);
    if (!usedP.length && !usedC.length) continue; // only names no unchanged line uses: added or removed
    let definitionCompared = false;
    let same = false, why = 'not both an import of a relative path';
    if (pb?.by === 'import' && cb?.by === 'import' && pb.imported && pb.imported === cb.imported) {
      const fp = resolveRelative(parent, pb.spec), fc = resolveRelative(candidate, cb.spec);
      if (!fp || !fc) why = 'a path not resolved to a file of the side';
      else if (path.relative(roots.parent, fp) !== path.relative(roots.candidate, fc)) why = `another file (${path.relative(roots.parent, fp)} against ${path.relative(roots.candidate, fc)})`;
      else { const a = exportText(fp, pb.imported), b = exportText(fc, cb.imported); same = a !== null && a === b; why = same ? 'the same file and export' : a === null || b === null ? 'its export not found as a declaration' : 'the export changed'; }
    } else if (pb?.by === 'import' && cb?.by === 'import') why = 'another imported name';
    else if (!broken('import-bind-moved') && pb?.by === 'local' && cb?.by === 'import' && cb.spec) ({ same, why } = movedText(P.sf, name, candidate, cb.spec, cb.imported)); // (m-hard-ask) moved out of the file
    else if (!broken('import-bind-moved') && pb?.by === 'import' && cb?.by === 'local' && pb.spec) ({ same, why } = movedText(C.sf, name, parent, pb.spec, pb.imported)); // (m-hard-ask) moved into the file
    if (!same && !broken('bound-definition') && pb && cb && !broken('import-bind-moved')) {
      const a = definition(P,pb,name,loaded.parent), b = definition(C,cb,name,loaded.candidate);
      if (sameDefinitions(a, b, roots)) {
        same = true;
        definitionCompared = true;
        why = 'the loaded named exports resolve to equal definitions and equal free bindings';
      }
    }
    const users = [...new Set(usedC.map((L) => { const u = C.units.filter((x) => L >= x.from && L <= x.to).sort((a, b) => (a.to - a.from) - (b.to - b.from))[0]; return u ? u.name : '(the module\'s top level)'; }))];
    out.push({ name, line: (cb ?? pb).line, parent: ptx, candidate: ctx, same, why, users, ...(definitionCompared ? { definitionCompared } : {}) });
  }
  // (the extension) a local top-level name both sides bind with a run-time value whose own binding text the change
  // rewrites, used by a line it left unchanged, in a value position, outside the declaration: nothing compares what the
  // users now read (a function value is a handle, and the users are no units). A name that is a unit itself runs on both
  // sides and is left out; so is a component file (.svelte, .vue), whose script's top-level names are each instance's.
  // LEAN_BREAK=import-bind-local: none of this
  if (!broken('import-bind-local') && !componentSide(candidate)) {
    const lp = localBindings(P.sf), lc = localBindings(C.sf);
    const unitP = topLevelFunctions(P.sf), unitC = topLevelFunctions(C.sf);
    const lineC = (pos) => C.sf.getLineAndCharacterOfPosition(pos).line + 1;
    for (const [name, c] of lc) {
      const p = lp.get(name);
      if (!p || p.kind !== c.kind || p.text === c.text || unitP.has(name) || unitC.has(name)) continue;
      const used = C.unchangedUses(name).filter((L) => !(L >= c.from && L <= c.to));
      if (!used.length) continue;
      const users = [...new Set(used.map((L) => { const u = C.units.filter((x) => L >= x.from && L <= x.to).sort((a, b) => (a.to - a.from) - (b.to - b.from))[0]; return u ? u.name : '(the module\'s top level)'; }))];
      out.push({ name, line: c.from, parent: `${p.kind} ${p.text.slice(0, 80)}`, candidate: `${c.kind} ${c.text.slice(0, 80)}`, same: false, why: 'a local declaration rewritten', users });
    }
  }
  return out;
}
// a component's side: the file itself, or the module its compiler emitted (its name the component's with the output
// extension after it: pr.mjs `.lean_<side>_<pid>_<name>.vue.js`), tested against the compilers' own extensions.
// LEAN_BREAK=import-bind-component-side: the name alone is tested, as in cadf8e6b8d (an emitted sibling never matched)
const componentSide = (f) => COMPONENT_FILE.test(String(f)) || (!broken('import-bind-component-side') && COMPONENT_FILE.test(String(f).replace(/\.[cm]?[jt]sx?$/, '')));
// a file's top-level names bound with a run-time value, each with its own binding text: a variable's kind and initializer
// (a destructured name: its element and the initializer), a class's name, heritage, decorators and static non-method
// members (a method's, a constructor's and an accessor's body are units, an instance field is the constructor's), an
// enum's text (a `const enum` is erased). A `declare` binds nothing at run time.
function localBindings(sf) {
  const lineOf = (p) => sf.getLineAndCharacterOfPosition(p).line + 1, norm = (s) => s.replace(/\s+/g, ' ').trim();
  const out = new Map();
  for (const st of sf.statements) {
    if (st.modifiers?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword)) continue;
    const span = { from: lineOf(st.getStart(sf)), to: lineOf(st.end) };
    if (ts.isVariableStatement(st)) {
      const kw = st.declarationList.flags & ts.NodeFlags.Const ? 'const' : st.declarationList.flags & ts.NodeFlags.Let ? 'let' : 'var';
      for (const d of st.declarationList.declarations) {
        if (requireOf(d.initializer)) continue; // a require: the import part's
        const init = d.initializer ? norm(d.initializer.getText(sf)) : '';
        if (ts.isIdentifier(d.name)) out.set(d.name.text, { kind: 'variable', text: `${kw} = ${init}`, ...span });
        else for (const e of d.name.elements ?? []) if (e.name && ts.isIdentifier(e.name)) out.set(e.name.text, { kind: 'variable', text: `${kw} ${norm(e.getText(sf))} from ${init}`, ...span });
      }
    } else if (ts.isEnumDeclaration(st) && !st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ConstKeyword)) out.set(st.name.text, { kind: 'enum', text: norm(st.getText(sf)), ...span });
    else if (ts.isClassDeclaration(st) && st.name) {
      const parts = [st.name.text, ...(st.heritageClauses ?? []).map((h) => norm(h.getText(sf))), ...(ts.getDecorators?.(st) ?? []).map((x) => norm(x.getText(sf)))];
      for (const m of st.members) if (m.modifiers?.some((x) => x.kind === ts.SyntaxKind.StaticKeyword) && !ts.isMethodDeclaration(m) && !ts.isGetAccessor(m) && !ts.isSetAccessor(m)) parts.push(norm(m.getText(sf)));
      out.set(st.name.text, { kind: 'class', text: parts.join(' | '), ...span });
    }
  }
  return out;
}
