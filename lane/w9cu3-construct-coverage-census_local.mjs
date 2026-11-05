// The w9cu census at a lean tree: every listed unit of one repository, linted at its commit inside a full checkout (the
// harness's own: no install), with the tree's lintFile; one JSON line per unit: its refusing rules in order.
//   node census_local.mjs <lean tree> <units.jsonl> <checkouts root> <out.jsonl>: the units of every PR whose checkout
//   <root>/<PR id> exists at the unit's commit; reads only (no git command writes there: another lane's checkouts)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const [lean, unitsFile, root, outFile] = process.argv.slice(2);
const { ts, topLevelFunctions, findingUnit, loadMany } = await import(path.join(lean, 'langs/ts/common.mjs'));
const { lintFile } = await import(path.join(lean, 'langs/ts/lint/lint.mjs'));
const git = (args) => execFileSync('git', args, { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const rows = fs.readFileSync(unitsFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => fs.existsSync(path.join(root, r.id)));
const byPr = new Map(); for (const r of rows) { if (!byPr.has(r.id)) byPr.set(r.id, []); byPr.get(r.id).push(r); }
const done = new Set(fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8').split('\n').filter(Boolean).map((l) => { const x = JSON.parse(l); return `${x.id}\0${x.file}\0${x.unit}`; }) : []);
const out = fs.openSync(outFile, 'a');
for (const [pr, us] of byPr) {
  const wt = path.join(root, pr);
  const head = git(['-C', wt, 'rev-parse', 'HEAD']).trim();
  const todo = us.filter((u) => u.commit === head && !done.has(`${u.id}\0${u.file}\0${u.unit}`)); if (!todo.length) continue;
  const t0 = Date.now(), commit = head;
  const files = [...new Set(todo.map((u) => u.file))].filter((f) => fs.existsSync(path.join(wt, f)));
  let loaded = new Map(); try { loaded = loadMany(files.map((f) => path.join(wt, f))); } catch (e) { process.stderr.write(`loadMany ${commit}: ${e.message}\n`); }
  for (const f of new Set(todo.map((u) => u.file))) {
    const abs = path.join(wt, f); const mine = todo.filter((u) => u.file === f);
    if (!fs.existsSync(abs)) { for (const u of mine) fs.writeSync(out, JSON.stringify({ ...u, error: 'file absent at commit' }) + '\n'); continue; }
    let findings, sf, units;
    try {
      const l = loaded.get(path.resolve(abs));
      findings = lintFile(abs, mine.map((u) => u.lines), l ? { loaded: l } : { project: true });
      sf = l?.sf ?? ts.createSourceFile(abs, fs.readFileSync(abs, 'utf8'), ts.ScriptTarget.Latest, true); units = topLevelFunctions(sf);
    } catch (e) { for (const u of mine) fs.writeSync(out, JSON.stringify({ ...u, error: 'lint: ' + String(e.message).slice(0, 300) }) + '\n'); continue; }
    // the node a finding names (its exact span) and the syntax kinds around it: the construct's shape, for every rule
    const lineStarts = sf.getLineStarts();
    const nodeAt = (g) => { const pos = lineStarts[g.line - 1] + g.col - 1, end = (lineStarts[g.endLine - 1] ?? 0) + g.endCol - 1; let hit = null; const walk = (n) => { if (n.getStart(sf) <= pos && n.getEnd() >= end) { if (n.getStart(sf) === pos && n.getEnd() === end) hit = n; ts.forEachChild(n, walk); } }; walk(sf); return hit; };
    const slotOf = (g) => { try { const n = nodeAt(g); if (!n) return null; const ks = [ts.SyntaxKind[n.kind]]; for (let p = n.parent, i = 0; p && i < 3; p = p.parent, i++) ks.push(ts.SyntaxKind[p.kind]); return ks.join('<'); } catch { return null; } };
    for (const u of mine) {
      const fs_ = findings.filter((g) => g.graded === undefined && findingUnit(sf, units, g)?.name === u.unit);
      fs.writeSync(out, JSON.stringify({ ...u, rules: [...new Set(fs_.map((g) => g.rule))], first: fs_[0]?.rule ?? null, findings: fs_.slice(0, 40).map((g) => ({ rule: g.rule, line: g.line, slot: slotOf(g), text: String(g.text ?? '').slice(0, 80), msg: String(g.msg).slice(0, 600) })) }) + '\n');
    }
  }
  process.stderr.write(`${pr} ${commit.slice(0, 10)} ${todo.length} units ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);
}
