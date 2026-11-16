// (lane m-tail-proof, design/memo-slots.md) useMemo and useCallback keep their value while their deps are the same: a
// component whose effect lists a useCallback function and sets state renders twice and settles, as under React, and
// lane B tells the pair apart. --break: LEAN_BREAK=memo-slots, a new function every render: the effect runs on every
// render, the state never settles, and lane B asks on the render loop.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
let dir = null;
const ok = (c, m) => { if (!c) { console.error(`memo-slots: FAIL ${m}`); if (dir) fs.rmSync(dir, { recursive: true, force: true }); process.exit(1); } checks++; };
const unit = (body) => `import { useState, useEffect, useCallback, useMemo } from 'react';
export function Counter(props: { n: number }) {
  const [count, setCount] = useState(0);
  const load = useCallback(() => props.n * 2, [props.n]);
  const doubled = useMemo(() => ({ value: load() }), [load]);
  useEffect(() => { setCount((c) => c + 1); }, [doubled]);
  ${body}
}
`;
dir = fs.mkdtempSync(path.join(here, '..', '.memo-slots-'));
fs.writeFileSync(path.join(dir, 'parent.tsx'), unit('return <span>{count + doubled.value}</span>;'));
fs.writeFileSync(path.join(dir, 'candidate.tsx'), unit('return <span>{doubled.value + count}</span>;'));
const run = (extra) => {
  const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.tsx'), '--candidate', path.join(dir, 'candidate.tsx'), '--unit', 'Counter', '--n', '20', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')).certificate.lanes.B; } catch { return { verdict: null, reason: `no verdict: exit ${r.status} ${String(r.stderr).slice(-300)}` }; }
};
try {
  const on = run(BREAK ? 'memo-slots' : null);
  ok(on.verdict === 'PASS-bounded', `the effect settles and the draws agree (lane B ${on.verdict}: ${String(on.reason ?? '').slice(0, 200)})`);
  const off = run('memo-slots');
  ok(off.verdict === 'ASK' && /render-loop|re-rendered/.test(JSON.stringify(off)), `with the switch off the render loops and lane B asks (lane B ${off.verdict}: ${String(off.reason ?? '').slice(0, 200)})`);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(`memo-slots: ${checks} checks pass`);
