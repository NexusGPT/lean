// (lane w9cp) The census of design/w9cp-repository-loader.md: per PR, over the files of its units, the bare specifiers
// lane B's loader fakes at the base (LEAN_BREAK=w9cp-map) that the repository's own map resolves (exec/repo-map.mjs
// repositoryModule), and the names the files read free (run.mjs sharedFreeReads: the names lane B fakes as
// `global:<name>`), each with what exec/repo-map.mjs definingFile says of it.
//   node design/w9cp-census.mjs <out.json> <tree>=<file>[,<file>...] ...
// A <tree> is a checkout (a full one, or the skeleton w9cp-skeleton.py writes: every path of the commit, with the
// contents of the manifests, the tsconfigs, the declaration files and the files named).
import fs from 'node:fs';
import path from 'node:path';
import { ts } from '../common.mjs';
import { sharedFreeReads, findRoot } from '../exec/run.mjs';
import { repositoryModule, definingFile } from '../exec/repo-map.mjs';

const [out, ...trees] = process.argv.slice(2);
const specifiers = (file) => {
  const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const s = new Set();
  const walk = (n) => {
    if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier && ts.isStringLiteralLike(n.moduleSpecifier) && !n.importClause?.isTypeOnly && !n.isTypeOnly) s.add(n.moduleSpecifier.text);
    if (ts.isCallExpression(n) && (n.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(n.expression) && n.expression.text === 'require')) && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0])) s.add(n.arguments[0].text);
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return [...s].filter((x) => !x.startsWith('.') && !x.startsWith('/') && !x.startsWith('node:'));
};
const rows = [];
for (const arg of trees) {
  const [tree, list] = arg.split('=');
  for (const rel of list.split(',').filter(Boolean)) {
    const file = path.join(tree, rel);
    if (!fs.existsSync(file)) { rows.push({ tree, file: rel, error: 'absent' }); continue; }
    const root = findRoot(file);
    const real = (x) => { try { return fs.realpathSync(x); } catch { return x; } };
    const insideRoot = (f) => real(f) === real(root) || real(f).startsWith(real(root) + path.sep);
    const mapped = [], reasons = [];
    for (const spec of specifiers(file)) {
      process.env.LEAN_BREAK = 'w9cp-map'; const before = repositoryModule(file, spec, insideRoot);
      process.env.LEAN_BREAK = ''; const after = repositoryModule(file, spec, insideRoot);
      if (!before?.file && after?.file) mapped.push({ spec, via: after.via, to: path.relative(tree, after.file) });
      else if (after?.reason) reasons.push({ spec, reason: after.reason });
    }
    let free = []; try { free = [...sharedFreeReads(file, file)].filter((x) => !['undefined', 'arguments', 'globalThis'].includes(x)); } catch (e) { free = [`(free reads failed: ${e.message})`]; }
    const globals = free.map((name) => { const d = definingFile(name, path.dirname(file)); return { name, ...(d ? { file: d.rel ?? null, ...(d.reason ? { faked: d.reason } : { loaded: true }) } : { undeclared: true }) }; });
    rows.push({ tree: path.basename(tree), file: rel, mapped, reasons, globals });
  }
}
fs.writeFileSync(out, JSON.stringify(rows, null, 1));
console.log(`${rows.length} files -> ${out}`);
