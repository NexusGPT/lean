// (lane m-hard-survivors-parity-cost, design/hunk-search.md) the row that pr.mjs prints says what lean did for the hunks
// the draws left with no witness: row.hunkSearch. A rendered unit of two hunks (a line of a memo the first render shows;
// a boundary in a click handler only two commands after the mount reach), through pr.mjs:
//   walked:   the hunk sequences ran: hunkSearch.sequences {ran, goals 1, attributed, inputs [{input, paths, witnessed}]},
//             no hunk left after them; on the row only, the cost: the share (unit, ceiling, used seconds), the draws'
//             CPU and the fit's room (the certificate keeps no seconds)
//   held:     LEAN_BREAK=hs-host2-hunk-sequences: the sequences do not start; hunkSearch names the gate (the switch) and
//             the hunk left with no witness, with its lines on each side
//   verdict:  the row's verdict is WITNESS in both (the key changes none)
// --break: LEAN_BREAK=hunk-search-key: no hunkSearch on the row (exit 0 when none).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), L = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-hunk-search-'));
const repo = path.join(dir, 'repo'); fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
const git = (...a) => spawnSync('git', ['-C', repo, '-c', 'user.name=lean', '-c', 'user.email=lean@localhost', ...a], { encoding: 'utf8' });
const panel = (w, cmp) => `import { useMemo, useState } from 'react';
import { isOk } from './pred';
import { useTitle } from './hook';
export interface Props { items: number[]; onSave: (n: number) => void }
export function Panel(props: Props) {
  const kept = useMemo(() => props.items
    .filter((x) => isOk(x))
    .map((x) => ({ v: x, w: x + ${w} })), [props.items]);
  const title = useTitle(kept.length);
  const [n, setN] = useState(0);
  const save = () => {
    setN(n + 1);
    if (n ${cmp} 1) props.onSave(n);
  };
  return (
    <div>
      <h1>{title}</h1>
      <button onClick={save}>save</button>
      <ul>{kept.map((k) => <li key={k.v}>{k.w}</li>)}</ul>
    </div>
  );
}
`;
git('init', '-q');
fs.writeFileSync(path.join(repo, 'package.json'), '{ "name": "lean-hunk-search", "private": true, "type": "module", "dependencies": { "react": "^18.0.0" } }\n');
fs.writeFileSync(path.join(repo, 'src/pred.ts'), 'export function isOk(x: number): boolean {\n  return x > 0;\n}\n');
fs.writeFileSync(path.join(repo, 'src/hook.ts'), "import { useMemo } from 'react';\nexport function useTitle(n: number): string {\n  return useMemo(() => 'items ' + n, [n]);\n}\n");
fs.writeFileSync(path.join(repo, 'src/Panel.tsx'), panel(1, '>')); git('add', '-A'); git('commit', '-q', '-m', 'base');
fs.writeFileSync(path.join(repo, 'src/Panel.tsx'), panel(2, '>=')); git('add', '-A'); git('commit', '-q', '-m', 'head');
const rowOf = (tag, brk) => {
  const out = path.join(dir, `${tag}.json`);
  spawnSync(process.execPath, [path.join(L, 'pr.mjs'), '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--json', out, '--out', path.join(dir, `${tag}.md`), '--runs-dir', path.join(dir, `runs-${tag}`), '--cache-dir', path.join(dir, `cache-${tag}`), '--fresh', '--n', '30', '--dafny-seconds', '5', '--no-project'], { env: { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, brk, BREAK ? 'hunk-search-key' : null].filter(Boolean).join(',') }, encoding: 'utf8', timeout: 900000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')).rows.find((r) => r.unit === 'Panel') ?? null; } catch { return null; }
};
const walked = rowOf('walked', null), held = BREAK ? null : rowOf('held', 'hs-host2-hunk-sequences');
fs.rmSync(dir, { recursive: true, force: true });
const j = (x) => JSON.stringify(x ?? null).slice(0, 400);
if (BREAK) { const none = !!walked && walked.hunkSearch === undefined; console.log(`hunk-search-key --break: no hunkSearch: ${none} (verdict ${walked?.verdict})`); process.exit(none ? 0 : 1); }
const checks = [];
const ok = (name, c, d) => { checks.push(!!c); console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${d ? `: ${d}` : ''}`); };
const w = walked?.hunkSearch, h = held?.hunkSearch;
ok('walked: the row carries hunkSearch with the sequences as they ran (goals, per input the paths and the hunks witnessed)', w?.sequences?.ran === true && w.sequences.goals >= 1 && Array.isArray(w.sequences.inputs) && w.sequences.inputs.some((x) => typeof x.paths === 'number' && x.witnessed.length > 0), j(w?.sequences));
ok('walked: no hunk left after the sequences; the cost (the share, the draws\' CPU, the fit\'s room) under the row\'s timing, no seconds on hunkSearch or the certificate', Array.isArray(w?.left) && w.left.length === 0 && typeof walked?.timing?.hunkSearch?.ceilingSeconds === 'number' && typeof walked.timing.hunkSearch.drawCpuSeconds === 'number' && typeof walked.timing.hunkSearch.room?.first?.roomSeconds === 'number' && !JSON.stringify(w).includes('Seconds') && !JSON.stringify(walked?.certificate?.lanes?.B?.bound?.hunkSearch ?? {}).includes('Seconds'), j({ left: w?.left, cost: walked?.timing?.hunkSearch }));
ok('walked: each input says why its paths attributed what they did: per path the differing steps and per hunk tried its reverted run at each', (w?.sequences?.inputs ?? []).some((x) => Array.isArray(x.attempts) && x.attempts.some((a) => a.differing?.length && a.hunks?.some((h) => Array.isArray(h.steps) && h.steps.length))), j((w?.sequences?.inputs ?? []).map((x) => x.attempts)));
ok('held: the switch holds the sequences: the gate named, the hunk left with its lines', h?.sequences === null && /hs-host2-hunk-sequences/.test(h?.gate ?? '') && h.left?.length === 1 && h.left[0].lines, j(h));
ok('verdict: WITNESS on both rows', walked?.verdict === 'WITNESS' && held?.verdict === 'WITNESS', j([walked?.verdict, held?.verdict]));
console.log(`hunk-search-key: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
