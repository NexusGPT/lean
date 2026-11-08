#!/usr/bin/env node
// The w9co checks: a platform global the program reads is a world surface lane B answers (design/w9co-platform-globals.md).
//   w9co-platform-globals  exec/fakes/web/platform.mjs platformGlobals: a module whose class extends HTMLElement loads,
//                    its unit's change a WITNESS (pair platform_extends, badge); a read of document.title is a typed
//                    string of the world, recorded on the trace, the swapped concatenation a WITNESS (pair platform_reads,
//                    title); the set is lib.dom.d.ts's, Node's own names left to the sandbox. Under the break: the load
//                    fails (ASK) and the read throws on both sides (PASS-bounded).
//   w9co-platform-reach    exec/new-unit.mjs platformTrap: a unit no parent holds whose reach names document only
//                    through a member call it never makes gets a test (pair new_unit_platform, tileCount); a unit
//                    holding document as a value keeps the stop. Under the break: `names document (dom.ts:4)`, no test.
//
//   node tests/w9co-platform-globals.mjs           each check green
//   node tests/w9co-platform-globals.mjs --break   each check once with its mechanism switched off: every one must be red
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { platformNames } from '../exec/fakes/web/platform.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const pairs = path.join(here, 'pairs');
const brk = process.argv.includes('--break');
const envOf = (m) => { const env = { ...process.env }; if (m) env.LEAN_BREAK = m; else delete env.LEAN_BREAK; return env; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9co-'));
// one check.mjs run: its verdict and certificate, or the reason it gave none
function check(args, m) {
  const out = path.join(tmp, `${Math.random().toString(36).slice(2)}.json`);
  const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), ...args, '--n', '30', '--no-project', '--out', out], { encoding: 'utf8', env: envOf(m), maxBuffer: 1 << 26 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return { verdict: `no output (exit ${r.status}): ${String(r.stderr).trim().split('\n').pop()}` }; }
}
const pair = (name, unit, m) => check(['--parent', path.join(pairs, name, 'parent.ts'), '--candidate', path.join(pairs, name, 'candidate.ts'), '--unit', unit], m);
const recordsOf = (v) => v.certificate?.newUnit?.records ?? [];

const checks = [
  ['w9co-platform-globals', 'a class extending HTMLElement loads and its change is seen; document.title is a typed read of the world', (m) => {
    const names = platformNames();
    const set = ['document', 'location', 'HTMLElement', 'DOMParser', 'navigator'].every((n) => names.has(n)) && !['Event', 'URL', 'window', 'self', 'name', 'onload'].some((n) => names.has(n)); // (lane hs-world-globals) navigator: an object the engine holds and the sandbox does not model is in the set (platform.mjs engineObject); the engine's classes (Event, URL) stay out
    const badge = pair('platform_extends', 'badge', m), title = pair('platform_reads', 'title', m), same = pair('platform_reads', 'titleLength', m);
    const read = (title.certificate?.lanes?.B?.witnesses ?? title.witnesses ?? []).length ? JSON.stringify(title).includes('global:document.title') : false;
    const ok = set && badge.verdict === 'WITNESS' && title.verdict === 'WITNESS' && read && same.verdict === 'PASS-bounded';
    return { ok, detail: `set: ${names.size} names (${set ? 'document, location, HTMLElement, DOMParser, navigator in; Event, URL, window, self, name, onload out' : 'not the declaration file\'s'}); badge ${badge.verdict}; title ${title.verdict}${read ? ' (the read of global:document.title on its witness)' : ''}; titleLength ${same.verdict}` };
  }, ['w9cy-environment-kind']], // (lane w9co2) the pairs' configs state a browser kind, whose host objects lane w9cy answers with the world's fakes when this set is off: the row breaks both, as tests/break.mjs has a row whose second mechanism also answers
  ['w9co-platform-reach', 'a unit naming document only through a member call it never makes gets a test; a value read keeps the stop', (m) => {
    const d = path.join(pairs, 'new_unit_platform');
    const tile = check(['--candidate', path.join(d, 'candidate.ts'), '--unit', 'tileCount'], m), has = check(['--candidate', path.join(d, 'candidate.ts'), '--unit', 'hasDocument'], m);
    const test = recordsOf(tile).find((r) => r.kind === 'new:proposed-test');
    const stop = recordsOf(has).some((r) => r.kind === 'new:coverage' && /names document \(candidate\.ts:12\)/.test(String(r.reason)));
    const ok = tile.verdict === 'NEW' && !!test && test.check?.failed === 0 && test.check?.world === 0 && stop;
    const why = (v) => recordsOf(v).filter((r) => r.kind === 'new:coverage').map((r) => String(r.reason).slice(0, 120)).join('; ');
    return { ok, detail: `tileCount ${tile.verdict}: ${test ? `test proposed, ${test.check?.passed} passed, ${test.check?.failed} failed, ${test.check?.world} world` : `no test: ${why(tile)}`}; hasDocument: ${stop ? 'the stop kept' : `no stop: ${why(has)}`}` };
  }],
];

let failed = 0;
for (const [name, what, run, also = []] of checks) {
  const r = run(brk ? [name, ...also].join(',') : null);
  const green = brk ? !r.ok : r.ok; // under --break each check must turn red
  if (!green) failed++;
  console.log(`| ${name} | ${what} | ${brk ? `LEAN_BREAK=${name}: ${r.ok ? 'still green' : 'red'}` : r.ok ? 'green' : 'red'} | ${green ? 'PASS' : 'FAIL'} | ${r.detail} |`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`w9co: ${checks.length} checks${brk ? ' under their breaks' : ''}, ${failed} failed`);
process.exit(failed ? 1 : 0);
