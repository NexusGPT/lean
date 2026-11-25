import { Environment } from '../exec/fake.mjs';
import { runPair, sandbox } from '../exec/run.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('./fixtures/timeout-detail/', import.meta.url));
let failures = 0;
{
  const env = new Environment(1);
  const phases = [];
  let active = 'a call';
  env.clockScope = { get phase() { return active; }, set phase(value) { phases.push(value); active = value; } };
  sandbox(env, dir).load(path.join(dir, 'load.parent.ts'));
  const expected = ['loading the module', 'evaluating top-level statements', 'loading the module', 'a call'];
  const ok = JSON.stringify(phases) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(ok ? 'ok' : 'FAIL', 'post-evaluation loader work returns to the loading phase', JSON.stringify(phases));
}
for (const [unit, phase] of [['(module)', 'evaluating top-level statements'], ['evaluate', 'a call']]) {
  const pair = unit === '(module)' ? 'load' : 'call';
  const r = await runPair({ unit, parent: path.join(dir, pair + '.parent.ts'), candidate: path.join(dir, pair + '.candidate.ts'), n: 1, ms: 35, seed: 1, project: false });
  const cut = r.bound?.clockCuts?.cut?.find(c => c.input === 0);
  const d = cut?.detail?.candidate;
  const ok = r.verdict === 'ASK' && !!cut?.candidate && !cut.parent && ['cpu','wall'].includes(d?.clock) &&
    d.limitMs > 0 && d.loadFactor >= 1 && d.phase === phase;
  if (!ok) failures++;
  console.log(ok ? 'ok' : 'FAIL', unit, r.verdict, r.reason, JSON.stringify(cut));
  console.log('ROW', JSON.stringify(r));
}
console.log('timeout-detail:', 3 - failures, 'of 3 checks pass');
process.exitCode = Number(failures > 0);
