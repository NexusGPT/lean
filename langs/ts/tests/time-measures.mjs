#!/usr/bin/env node
// (lane m-merge-lean, the lead's word of 22 Nov) the test files whose red or green is time (tests/suite-table.json, reason
// time-measure) are not started by the suite: their result moves with the machine's load. This tool runs them ONE AT A
// TIME, alone, each with its own exit, and prints one line per file and a summary; the lead runs it on a quiet machine
// before an adoption. It states the load before each file.
//   node tests/time-measures.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ts = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const table = JSON.parse(fs.readFileSync(path.join(ts, 'tests', 'suite-table.json'), 'utf8'));
const files = Object.entries(table.named ?? {}).filter(([, r]) => r === 'time-measure').map(([f]) => f).sort();
let red = 0;
for (const f of files) {
  const load = os.loadavg()[0].toFixed(1), t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(ts, f)], { cwd: ts, encoding: 'utf8', maxBuffer: 1 << 26 });
  const last = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim().split('\n').pop() ?? '';
  if (r.status !== 0) red++;
  console.log(`${r.status === 0 ? 'PASS' : 'FAIL'} ${f} | load ${load} at its start | ${Math.round((Date.now() - t0) / 1000)} s | ${last.slice(0, 200)}`);
}
console.log(`time-measures: ${files.length} file(s), ${red} red`);
process.exit(red ? 1 : 0);
