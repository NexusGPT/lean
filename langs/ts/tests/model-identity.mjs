#!/usr/bin/env node
// The identity reading (design/model-identity.md): the value reading decides an identity test of two objects from the
// operands' origins (translate/identity.mjs), never their contents; an undecided one is the uninterpreted test, which the
// identity guard withholds; the conformance bridge reads one object at two places of an input the value reading writes
// as outside its domain (bridge.mjs sharedWritten), never as two trees. `--break` runs under LEAN_BREAK=model-identity:
// the value reading compares contents again and the bridge builds two trees, so the checks below go red (exit 1).
// Run: node langs/ts/tests/model-identity.mjs [--break]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.argv.includes('--break')) process.env.LEAN_BREAK = 'model-identity';
const { sharedWritten } = await import('../conformance/bridge.mjs');
const here = path.dirname(fileURLToPath(import.meta.url));
const translate = path.join(here, '..', 'translate', 'translate.mjs');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-model-identity-'));
let fail = 0;
const say = (ok, what, saw) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${saw ? ': ' + saw : ''}`); if (!ok) fail++; };

// ----- the translator: each identity slot of the value reading (heap off: the heap core reads identity itself) -----
const file = path.join(out, 'slots.ts');
fs.writeFileSync(file, [
  'export type Item = { id: number };',
  'export function spreadSame(a: number[]): boolean { const b = [...a]; return b === a; }',
  'export function aliasSame(a: number[]): boolean { const b = a; return b === a; }',
  'export function twoCopies(a: number[]): boolean { const b = a.slice(); const c = a.concat(); return b !== c; }',
  'export function twoInputs(a: number[], b: number[]): boolean { return a === b; }',
  'export function rebound(a: number[]): boolean { let b = a; b = [...a]; return b === a; }',
  'export function assigned(x: Item): boolean { return Object.assign({}, x) === x; }',
  'export function sorted(a: number[]): boolean { return a.sort() === a; }',
  'export function isCopy(a: number[]): boolean { return Object.is(Array.from(a), a); }',
  'export function findsCopy(x: Item): boolean { const y = { ...x }; return [y].includes(x); }',
  'export function placeOfSelf(x: Item, z: Item): number { return [{ ...z }, x].indexOf(x); }',
  'export function holds(xs: Item[], x: Item): boolean { return xs.includes(x); }',
  'export function holdsBySome(xs: Item[], x: Item): boolean { return xs.some((y) => y === x); }',
  'export function inCallback(a: number[]): boolean { const b = [...a]; return [b].some((y) => y === a); }',
  ''].join('\n'));
const dfy = path.join(out, 'slots.dfy');
const r = spawnSync(process.execPath, [translate, file, '--core', '--suffix', 'parent', '--no-project', '--out', dfy, '--prelude', path.join(out, 'slots.pre.dfy')], { encoding: 'utf8' });
say(r.status === 0, 'the fixture translates', r.status === 0 ? '' : `${r.stderr}${r.stdout}`.slice(0, 300));
const text = r.status === 0 ? fs.readFileSync(dfy, 'utf8') : '';
const body = (u) => (text.match(new RegExp(`^function ${u}_parent\\([^\\n]*\\n\\{\\n([\\s\\S]*?)\\n\\}`, 'm')) ?? [])[1] ?? '';
const last = (u) => body(u).trim().split('\n').at(-1).trim();
say(last('spread_same') === 'false', 'a spread copy against its source: false', last('spread_same'));
say(last('alias_same') === 'true', 'a const name of a parameter against the parameter: true', last('alias_same'));
say(last('two_copies') === 'true', 'two copies of one source: two objects (!== is true)', last('two_copies'));
say(/^ext_identical_seq_int_seq_int\(a, b\)$/.test(last('two_inputs')), 'two parameters: the uninterpreted test (an input may make them one object)', last('two_inputs'));
say(/^ext_identical_seq_int_seq_int\(b, a\)$/.test(last('rebound')), 'a rebound let: undecided', last('rebound'));
say(/; false\)$/.test(last('assigned')), 'Object.assign into a literal: the literal, a new object', last('assigned'));
say(/; false\)$/.test(last('is_copy')), 'Object.is of Array.from and its source: false', last('is_copy'));
say(last('finds_copy') === 'false', 'includes over a literal holding a copy: false', last('finds_copy'));
say(/; 1\)$/.test(last('place_of_self')), 'indexOf over a literal [copy, x] of x: 1', last('place_of_self'));
say(/exists ii_ :: [^\n]*ext_identical_Item_Item\(e_, ix\d+_\)/.test(body('holds')), 'includes over an input array: the identity test per element', body('holds'));
say(/ext_identical_Item_Item\(y, x\)/.test(body('holds_by_some')), 'some((y) => y === x): the same identity test', body('holds_by_some'));
say(/ext_identical_seq_int_seq_int\(y, a\)/.test(text), 'a test in a callback: undecided (the callback may be handed the copy)');
// the identity guard (heap.mjs): an undecided search of an object is exposed, a decided one is not
const r2 = spawnSync(process.execPath, [translate, file, '--core', '--suffix', 'parent', '--no-project', '--heap', '--heap-units', '-', '--out', path.join(out, 'g.dfy'), '--prelude', path.join(out, 'g.pre.dfy')], { encoding: 'utf8' });
const gtext = r2.status === 0 ? fs.readFileSync(path.join(out, 'g.dfy'), 'utf8') : '';
const g = (u) => { try { return JSON.parse((gtext.match(new RegExp(`^// GUARD ${u}_parent: (.*)$`, 'm')) ?? [])[1] ?? 'null'); } catch { return null; } };
say(r2.status === 0 && (g('holds')?.exposed ?? []).includes('identity comparison of two references'), 'the guard: an undecided search of an object is exposed', JSON.stringify(g('holds')));
say(r2.status === 0 && g('finds_copy') && !(g('finds_copy').exposed ?? []).includes('identity comparison of two references'), 'the guard: a decided search is not', JSON.stringify(g('finds_copy')));

// ----- the bridge: one object at two places of a written input -----
const leaf = { v: 1 };
say(sharedWritten([{ name: 'a', value: leaf }, { name: 'b', value: leaf }], new Set(['a'])) !== null, 'sharedWritten: one leaf at two arguments, one written');
say(sharedWritten([{ name: 'xs', value: [leaf] }, { name: 'b', value: leaf }], new Set(['xs'])) !== null, 'sharedWritten: an element of a written array is the other argument');
say(sharedWritten([{ name: 'a', value: leaf }, { name: 'b', value: leaf }], new Set()) === null, 'sharedWritten: a read-only unit keeps the input');
say(sharedWritten([{ name: 'a', value: { v: 1 } }, { name: 'b', value: { v: 1 } }], new Set(['a'])) === null, 'sharedWritten: two leaves with equal contents are two objects');

// ----- the conformance step on identity_alias: the aliased input is outside the domain, never a disagreement -----
const work = path.join(out, 'conf');
const pr = spawnSync(process.execPath, [path.join(here, '..', 'conformance', 'pair.mjs'), path.join(here, 'pairs', 'identity_alias'), work, '--n', '30'], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
let res = null; try { res = JSON.parse(fs.readFileSync(path.join(work, 'result.json'), 'utf8')); } catch { /* below */ }
say(pr.status === 0 && !!res, 'the conformance step runs identity_alias', pr.status === 0 ? '' : `${pr.stderr}`.slice(0, 300));
for (const u of ['readAfterWrite', 'readAfterPush']) {
  const rec = res?.units?.find((x) => x.unit === u);
  const outside = rec ? Object.entries(rec.sides.parent).filter(([k]) => k.includes('one object at two places of the input')).reduce((s, [, n]) => s + n, 0) : 0;
  say(!!rec && rec.disagreements.length === 0 && outside > 0, `${u}: no disagreement, the shared input outside the value reading's domain`, rec ? `${rec.disagreements.length} disagree, ${outside} outside (one object at two places)` : 'no record');
}
fs.rmSync(out, { recursive: true, force: true });
console.log(fail ? `${fail} FAILED` : 'all ok');
process.exit(fail ? 1 : 0);
