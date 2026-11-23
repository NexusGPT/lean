// (m-merge-lean, design/import-binding.md, the lead's ruling of 23 Nov) the value a name of another module holds, read by
// syntax alone, for the search's near pool (search.mjs unitBranches) and the draws' pool (spec.mjs) alike.
import path from 'node:path';
import fs from 'node:fs';
import { ts } from '../common.mjs';
import { broken } from '../break.mjs';
export const NEAR_IMPORT_HOPS = 2, NEAR_IMPORT_FILES = 8; // (m-merge-lean, design/import-binding.md) a guard's constant followed through its import binding
// (design/import-binding.md) the value a name of another module holds, read by syntax alone: the module the name's import
// binding resolves to (a relative specifier: the file, or the file with a source extension, or its folder's index), its
// exported declaration of that name (`export const N = <init>`, `const N = <init>` with `export { N }`), or a re-export
// (`export { N } from './m'`, `export { M as N } from './m'`) followed on, NEAR_IMPORT_HOPS modules deep. The initializer
// gives a value: a regular-expression literal, `new RegExp('<text>')`, a string, a number, or a list of them. Anything
// else gives none. -> [{ kind: 'regex' | 'string' | 'number', value, flags? }]
const SOURCE_EXTS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.mjs', '.cjs', '.jsx'];
function resolveRelative(from, spec) {
  if (!spec.startsWith('.')) return null;
  const base = path.resolve(path.dirname(from), spec), tries = [base, ...SOURCE_EXTS.map((e) => base.replace(/\.[cm]?js$/, '') + e), ...SOURCE_EXTS.map((e) => path.join(base, 'index' + e))];
  for (const f of tries) { try { if (fs.statSync(f).isFile()) return f; } catch { /* not this one */ } }
  return null;
}
const parsed = new Map();
const parseFile = (f) => { if (parsed.has(f)) return parsed.get(f); let sf = null; try { sf = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true); } catch { sf = null; } if (parsed.size > 256) parsed.clear(); parsed.set(f, sf); return sf; };
function valuesOfInit(e) {
  while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || (ts.isSatisfiesExpression?.(e) ?? false))) e = e.expression;
  if (!e) return [];
  if (ts.isRegularExpressionLiteral(e)) { const m = /^\/(.*)\/([a-z]*)$/s.exec(e.text); return m ? [{ kind: 'regex', value: m[1], flags: m[2] }] : []; }
  if (ts.isNewExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'RegExp' && e.arguments?.[0] && (ts.isStringLiteral(e.arguments[0]) || ts.isNoSubstitutionTemplateLiteral(e.arguments[0]))) return [{ kind: 'regex', value: e.arguments[0].text, flags: e.arguments[1] && ts.isStringLiteral(e.arguments[1]) ? e.arguments[1].text : '' }];
  if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return [{ kind: 'string', value: e.text }];
  if (ts.isNumericLiteral(e)) return [{ kind: 'number', value: Number(e.text) }];
  if (ts.isArrayLiteralExpression(e)) return e.elements.slice(0, 32).flatMap(valuesOfInit);
  if (ts.isNewExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'Set' && e.arguments?.[0]) return valuesOfInit(e.arguments[0]);
  return [];
}
function exportedValues(file, name, hop, seen) {
  if (hop > NEAR_IMPORT_HOPS || seen.size >= NEAR_IMPORT_FILES || seen.has(`${file}#${name}`)) return [];
  seen.add(`${file}#${name}`);
  const sf = parseFile(file); if (!sf) return [];
  let local = null;
  for (const st of sf.statements) {
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.name.text === name && d.initializer) local = d.initializer;
    if (ts.isExportDeclaration(st) && st.exportClause && ts.isNamedExports(st.exportClause)) for (const el of st.exportClause.elements) {
      if (el.name.text !== name) continue;
      const orig = el.propertyName?.text ?? el.name.text;
      if (st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier)) { const f = resolveRelative(file, st.moduleSpecifier.text); return f ? exportedValues(f, orig, hop + 1, seen) : []; }
      if (orig !== name) return exportedValues(file, orig, hop, seen);
    }
  }
  return local ? valuesOfInit(local) : [];
}
// the values of a name a guard reads that its own file imports (`import { N } from './m'`, `import { M as N } from './m'`)
export function importedValues(sf, name) {
  if (broken('import-binding') || !sf?.fileName) return [];
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || st.importClause?.isTypeOnly) continue;
    const nb = st.importClause?.namedBindings; if (!nb || !ts.isNamedImports(nb)) continue;
    for (const el of nb.elements) if (el.name.text === name) { const f = resolveRelative(sf.fileName, st.moduleSpecifier.text); return f ? exportedValues(f, el.propertyName?.text ?? name, 1, new Set()) : []; }
  }
  return [];
}
