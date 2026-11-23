// (lane m-hard-survivors-parity-cost, design/hunk-search.md "One emit path for a reversion") the candidate with a hunk put
// back is emitted as the candidate is, so a reversion compares like with like under every switch. Two rendered units of
// two hunks through pr.mjs (the first hunk, a constant of a memo, shows after every command; a handler calls a package's
// function on every command):
//   unreached: the second hunk is a boundary no command path reaches (n against 100 after two commands): it changes
//              nothing on any walked path. With read-parity off as with it on: no witness of it (hunkSearch.left holds
//              it); before, with read-parity off the plain sibling read the package's function once where the marked
//              candidate read it twice, and that difference gave the second hunk a witness it did not cause
//   reached:   the second hunk is the boundary the second command reaches (n against 1): its sequence witness under both
//              settings, no hunk left
// --break: LEAN_BREAK=revert-marks,read-parity: the false witness again (no hunk left on `unreached`; exit 0 when so).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), L = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-revert-marks-'));
const unit = (weight, cmp, bound) => `import { useMemo, useState } from 'react';
import { send } from 'metrics-kit';
export interface Props { items: number[]; onSave: (n: number) => void }
export function Panel(props: Props) {
  const kept = useMemo(() => ({
    rows: props.items.filter((x) => x > 0),
    weight: ${weight} }), [props.items]);
  const [n, setN] = useState(0);
  const save = () => {
    setN(n + 1);
    send('click', n);
    props.onSave(kept.weight);
    if (n ${cmp} ${bound}) props.onSave(n);
  };
  return (
    <div>
      <button onClick={save}>save</button>
      <ul>{kept.rows.map((k) => <li key={k}>{k}</li>)}</ul>
    </div>
  );
}
`;
const rowOf = (tag, bound, brk) => {
  const repo = path.join(dir, tag); fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  const git = (...a) => spawnSync('git', ['-C', repo, '-c', 'user.name=lean', '-c', 'user.email=lean@localhost', ...a], { encoding: 'utf8' });
  git('init', '-q');
  fs.writeFileSync(path.join(repo, 'package.json'), '{ "name": "lean-revert-marks", "private": true, "type": "module", "dependencies": { "react": "^18.0.0", "metrics-kit": "^1.0.0" } }\n');
  fs.writeFileSync(path.join(repo, 'src/Panel.tsx'), unit(1, '>', bound)); git('add', '-A'); git('commit', '-q', '-m', 'base');
  fs.writeFileSync(path.join(repo, 'src/Panel.tsx'), unit(2, '>=', bound)); git('add', '-A'); git('commit', '-q', '-m', 'head');
  const out = path.join(dir, `${tag}.json`);
  spawnSync(process.execPath, [path.join(L, 'pr.mjs'), '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--json', out, '--out', path.join(dir, `${tag}.md`), '--runs-dir', path.join(dir, `runs-${tag}`), '--cache-dir', path.join(dir, `cache-${tag}`), '--fresh', '--n', '30', '--dafny-seconds', '5', '--no-project'], { env: { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, brk].filter(Boolean).join(',') }, encoding: 'utf8', timeout: 900000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')).rows.find((r) => r.unit === 'Panel') ?? null; } catch { return null; }
};
const left = (r) => (r?.hunkSearch?.left ?? null);
const seqWitnessed = (r) => (r?.hunkSearch?.sequences?.inputs ?? []).flatMap((x) => x.witnessed ?? []);
const j = (x) => JSON.stringify(x ?? null).slice(0, 300);
if (BREAK) {
  const u = rowOf('unreached-break', 100, 'revert-marks,read-parity');
  fs.rmSync(dir, { recursive: true, force: true });
  const back = Array.isArray(left(u)) && left(u).length === 0 && seqWitnessed(u).length > 0;
  console.log(`revert-marks --break: the false witness again: ${back} ${j(u?.hunkSearch)}`);
  process.exit(back ? 0 : 1);
}
const uOff = rowOf('unreached-off', 100, 'read-parity'), uOn = rowOf('unreached-on', 100, null), rOff = rowOf('reached-off', 1, 'read-parity'), rOn = rowOf('reached-on', 1, null);
fs.rmSync(dir, { recursive: true, force: true });
const checks = [];
const ok = (name, c, d) => { checks.push(!!c); console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${d ? `: ${d}` : ''}`); };
ok('unreached, read-parity off: no witness of the second hunk (it is left)', left(uOff)?.length === 1 && seqWitnessed(uOff).length === 0, j(uOff?.hunkSearch));
ok('unreached, read-parity on: no witness of the second hunk (it is left)', left(uOn)?.length === 1 && seqWitnessed(uOn).length === 0, j(uOn?.hunkSearch?.left));
ok('reached, read-parity off: the second hunk\'s sequence witness, no hunk left', left(rOff)?.length === 0 && seqWitnessed(rOff).length === 1, j(rOff?.hunkSearch?.sequences));
ok('reached, read-parity on: the second hunk\'s sequence witness, no hunk left', left(rOn)?.length === 0 && seqWitnessed(rOn).length === 1, j(rOn?.hunkSearch?.sequences));
ok('all four rows WITNESS (the first hunk\'s draws)', [uOff, uOn, rOff, rOn].every((r) => r?.verdict === 'WITNESS'), j([uOff, uOn, rOff, rOn].map((r) => r?.verdict)));
console.log(`revert-marks: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
