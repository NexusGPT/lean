// (lane m-speed, design/memory-stop.md) the ledger worker's last words are kept: a worker that dies with an error report
// leaves its report line in worker-exit.json (lastWords, the last 4,000 characters in tail), and its state's reason
// names it (`crash: <line>`); a worker that ends with no error line keeps reason as before.
// `node tests/ledger-last-words.mjs` passes; `--break` (LEAN_BREAK=ledger-last-words) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
if (process.argv.includes('--break')) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'ledger-last-words'].filter(Boolean).join(',');
const { supervise } = await import('../ci/supervise.mjs');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const run = async (code) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-last-words-')); try { await supervise(dir, { command: process.execPath, args: ['-e', code], timeoutMs: 60000, env: process.env }); } catch { /* no tasks in this folder */ } let w = null; try { w = JSON.parse(fs.readFileSync(path.join(dir, 'worker-exit.json'), 'utf8')); } catch { w = null; } fs.rmSync(dir, { recursive: true, force: true }); return w; };
const pad = "process.stderr.write('x'.repeat(5000) + '\\n');";
const a = await run(`process.stderr.write('lean: the ledger worker read 12 units\\n'); process.stderr.write('<--- Last few GCs --->\\nFATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - out of something\\n'); ${pad} process.exit(9);`);
ok(a?.state === 'crash' && /^crash: FATAL ERROR: Ineffective mark-compacts/.test(String(a?.reason ?? '')) && /FATAL ERROR/.test(String(a?.lastWords ?? '')) && String(a?.tail ?? '').length === 4000, `a crash after 5,000 characters of other words keeps its report line and its last 4,000 characters (${a?.state}: ${String(a?.reason ?? '').slice(0, 80)}; tail ${String(a?.tail ?? '').length})`);
const b = await run(`process.stderr.write('just words\\n'); process.exit(3);`);
ok(b?.state === 'crash' && !b?.reason && b?.lastWords === null, `a crash with no error line keeps no invented reason (${b?.state}; ${b?.reason}; ${b?.lastWords})`);
if (failed) { console.log(`ledger-last-words: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`ledger-last-words: ${checks} checks pass`);
