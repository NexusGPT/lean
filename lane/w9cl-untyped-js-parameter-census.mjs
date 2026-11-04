// w9cl census: the parameters refused as untyped JavaScript in the census units, with their use kinds, what
// `--any-type` proposes, what exec/proposed.mjs proposes (on the lean tree named), and the admission of 30 plain draws.
//   node w9cl-untyped-js-parameter-census.mjs <lean tree> <rows.json> <files dir> > census.json
// rows.json: [{ id, file, unit }] (the untyped-js rows of the records); files dir: <id>/<file> the head's text
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const [lean, rowsFile, filesDir] = process.argv.slice(2);
const ts_ = path.join(lean, 'langs', 'ts');
const imp = (p) => import(pathToFileURL(path.join(ts_, p)).href);
const { ts, loadProgram, topLevelFunctions, untypedJsUnit } = await imp('common.mjs');
const { specOf } = await imp('exec/spec.mjs');
const { inputsFor } = await imp('exec/gen.mjs');
const { admitted } = await imp('exec/declared.mjs');
const { lintFile } = await imp('lint/lint.mjs');

const rows = JSON.parse(fs.readFileSync(rowsFile, 'utf8'));
const units = new Map();
for (const r of rows) units.set(`${r.id}\t${r.file}\t${r.unit}`, r);
const out = [];
const anyTypeOf = new Map();
for (const [key, r] of units) {
  const file = path.join(filesDir, r.id, r.file);
  let reading; try { reading = loadProgram(file, { project: false }); } catch (e) { out.push({ ...r, error: `load: ${e.message}` }); continue; }
  const u = topLevelFunctions(reading.sf).get(r.unit);
  if (!u) { out.push({ id: r.id, file: r.file, unit: r.unit, error: 'no such unit' }); continue; }
  if (!anyTypeOf.has(file)) { let fs0 = []; try { fs0 = lintFile(file, null, { anyType: true, project: false }); fs0 = Array.isArray(fs0) ? fs0 : fs0.findings ?? []; } catch (e) { fs0 = []; } anyTypeOf.set(file, fs0.filter((f) => f.rule === 'any-type' && f.kind === 'parameter')); }
  let spec = null, err = null; try { spec = specOf(file, r.unit, { project: false, loaded: reading }); } catch (e) { err = e.message; }
  const why = untypedJsUnit(reading.sf, u);
  const lineOf = (n) => reading.sf.getLineAndCharacterOfPosition(n.getStart(reading.sf)).line + 1;
  const params = [];
  u.params.forEach((p, i) => {
    if (p.name.getText(reading.sf) === 'this' || p.type || ts.getJSDocType(p)) return;
    const name = p.name.getText(reading.sf);
    const at = anyTypeOf.get(file).find((f) => f.name === name && f.line === lineOf(p) && f.unit === r.unit) ?? anyTypeOf.get(file).find((f) => f.name === name && f.line === lineOf(p));
    const pr = (spec?.proposed ?? []).find((x) => x.param === i);
    params.push({ name, uses: usesOf(i), anyType: at ? (at.proposal ?? `(${at.label}: ${String(at.msg).replace(/^`[^`]*` is any \(inferred\); /, '').slice(0, 90)})`) : '(no finding)', proposed: pr ? pr.type : null, from: pr?.from ?? null });
    function usesOf(k) { return (spec?.proposed ?? []).find((x) => x.param === k)?.uses ?? null; }
  });
  // 30 plain draws, as a unit no parent holds draws them (new-unit.mjs: inputsFor on the spec, no environment), judged
  // by the declaration: admitted, and admitted only because a parameter is any (the `wide` mark of a fault)
  let adm = null;
  if (spec?.declared) {
    let yes = 0, wide = 0;
    for (let i = 0; i < 30; i++) {
      let args; try { args = inputsFor(spec, 1, i, null); } catch { continue; }
      if (admitted(spec.declared, args) === 'yes') { yes++; if (spec.declared.params.some((p, k) => p.spec?.all && !(p.optional && args[k] === undefined))) wide++; }
    }
    adm = { admitted: yes, wide };
  }
  out.push({ id: r.id, file: r.file, unit: r.unit, refused: !!why, params, admission: adm, ...(err ? { error: err } : {}) });
}
console.log(JSON.stringify(out, null, 1));
