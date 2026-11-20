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
  return { file, sf, binds, unchangedUses, units };
}
const EXTS = ['', '.ts', '.tsx', '.mts', '.cts', '.d.ts', '.js', '.jsx', '.mjs', '.cjs'];
function resolveRelative(from, spec) {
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
export function rebindings(parent, candidate, roots) {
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
    let same = false, why = 'not both an import of a relative path';
    if (pb?.by === 'import' && cb?.by === 'import' && pb.imported && pb.imported === cb.imported) {
      const fp = resolveRelative(parent, pb.spec), fc = resolveRelative(candidate, cb.spec);
      if (!fp || !fc) why = 'a path not resolved to a file of the side';
      else if (path.relative(roots.parent, fp) !== path.relative(roots.candidate, fc)) why = `another file (${path.relative(roots.parent, fp)} against ${path.relative(roots.candidate, fc)})`;
      else { const a = exportText(fp, pb.imported), b = exportText(fc, cb.imported); same = a !== null && a === b; why = same ? 'the same file and export' : a === null || b === null ? 'its export not found as a declaration' : 'the export changed'; }
    } else if (pb?.by === 'import' && cb?.by === 'import') why = 'another imported name';
    const users = [...new Set(usedC.map((L) => { const u = C.units.filter((x) => L >= x.from && L <= x.to).sort((a, b) => (a.to - a.from) - (b.to - b.from))[0]; return u ? u.name : '(the module\'s top level)'; }))];
    out.push({ name, line: (cb ?? pb).line, parent: ptx, candidate: ctx, same, why, users });
  }
  return out;
}
