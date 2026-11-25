import { runPair } from '../exec/run.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('./fixtures/timeout-detail/', import.meta.url));
let failures = 0;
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
console.log('timeout-detail:', 2 - failures, 'of 2 checks pass');
process.exitCode = Number(failures > 0);
