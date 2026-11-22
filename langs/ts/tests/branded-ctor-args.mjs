// (lane m-tail-proof, design/branded-ctor-args.md) A method of a class holding a private name, whose constructor takes
// arguments, runs on a receiver its constructor made from arguments the world answers: the pair is told apart.
// --break: LEAN_BREAK=branded-ctor-args, lane B asks (private-brand) as before.
import fs from 'node:fs'; import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`branded-ctor-args: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (body) => `export interface Config { prefix: string; limit: number }
export class Tagger {
  #prefix: string;
  #limit: number;
  constructor(config: Config) { this.#prefix = config.prefix; this.#limit = config.limit; }
  tag(n: number): number {
    ${body}
  }
}
`;
// (lane m-merge-lean, 22 Nov) the folder is outside the tree and is taken away at the end, also when a check ends the process (process.exit) or a signal does
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'branded-ctor-args-'));
const takeAway = () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', takeAway); for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { takeAway(); process.exit(128 + (sig === 'SIGTERM' ? 15 : 2)); });
// the head reorders the sum: the same behaviour, which lane B's draws must read on a receiver to say
fs.writeFileSync(path.join(dir, 'parent.ts'), unit('return this.#prefix.length + Math.min(n, this.#limit) * 2;'));
fs.writeFileSync(path.join(dir, 'candidate.ts'), unit('return Math.min(n, this.#limit) * 2 + this.#prefix.length;'));
const run = (extra) => {
  const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'Tagger.tag', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')).certificate.lanes.B; } catch { return { verdict: null, reason: `no verdict: exit ${r.status} ${String(r.stderr).slice(-300)}` }; }
};
try {
  const on = run(BREAK ? 'branded-ctor-args' : null);
  ok(on.verdict === 'PASS-bounded', `the receiver is made by the constructor from drawn arguments and the draws agree (lane B ${on.verdict}: ${String(on.reason ?? '').slice(0, 160)})`);
  const off = run('branded-ctor-args');
  ok(off.verdict === 'ASK' && /private-brand/.test(JSON.stringify(off)), `with the switch off lane B asks on the private brand (lane B ${off.verdict}: ${String(off.reason ?? '').slice(0, 160)})`);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(`branded-ctor-args: ${checks} checks pass`);
