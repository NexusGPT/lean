// lint_units.mjs <lean tree> <file> <unit>...: the unit's refusing findings (rule, line, message) by the tree's lintFile
import path from 'node:path';
const [lean, file, ...names] = process.argv.slice(2);
const { ts, topLevelFunctions, findingUnit, loadProgram } = await import(path.join(lean, 'langs/ts/common.mjs'));
const { lintFile } = await import(path.join(lean, 'langs/ts/lint/lint.mjs'));
const l = loadProgram(file, { project: true }); const units = topLevelFunctions(l.sf);
for (const n of names) {
  const u = units.get(n); if (!u) { console.log(n, 'not found'); continue; }
  const s = l.sf.getLineAndCharacterOfPosition(u.node.getStart(l.sf)).line + 1, e = l.sf.getLineAndCharacterOfPosition(u.node.getEnd()).line + 1;
  const f = lintFile(file, [[s, e]], { loaded: l }).filter((g) => g.graded === undefined && findingUnit(l.sf, units, g)?.name === n);
  console.log(n, f.length ? '' : 'ADMITTED'); for (const g of f.slice(0, 6)) console.log(`  ${g.line} ${g.rule} ${String(g.msg).slice(0, 600)}`);
}
