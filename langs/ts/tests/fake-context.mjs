// (lane m-tail-proof, design/fake-context.md) A component reads a context its module imports from a package the run fakes:
// the context is the world's handle, never one lean's createContext made, so both renders read the same handle and the
// changed output is told apart. --break: LEAN_BREAK=fake-context, the handle is taken for lean's context and the renders
// differ (render-impure), as before.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`fake-context: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (k) => `import { useContext } from 'react';
import PanelContext from 'panel-context-absent-package';
export function Panel(props: { n: number }) {
  const ctx = useContext(PanelContext);
  return <div>{props.n * ${k}}{ctx ? 'on' : 'off'}</div>;
}
`;
const dir = fs.mkdtempSync(path.join(here, '..', '.fake-context-')); // beside the suite, as ci/worktree.test.mjs makes its repository
let on, off;
try {
  fs.writeFileSync(path.join(dir, 'parent.tsx'), unit(2));
  fs.writeFileSync(path.join(dir, 'candidate.tsx'), unit(3));
  const run = (extra) => {
    const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
    const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
    const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.tsx'), '--candidate', path.join(dir, 'candidate.tsx'), '--unit', 'Panel', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
    try { return JSON.parse(fs.readFileSync(out, 'utf8')).certificate.lanes.B; } catch { return { verdict: null, reason: `no verdict: exit ${r.status} ${String(r.stderr).slice(-300)}` }; }
  };
  on = run(BREAK ? 'fake-context' : null);
  off = run('fake-context');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
ok(on.verdict === 'WITNESS', `the faked context is one handle on both renders and the changed output is told apart (lane B ${on.verdict}: ${String(on.reason ?? '').slice(0, 160)})`);
ok(off.verdict !== 'WITNESS', `with the switch off the handle is taken for lean's context (lane B ${off.verdict}: ${String(off.reason ?? '').slice(0, 160)})`);
console.log(`fake-context: ${checks} checks pass`);
