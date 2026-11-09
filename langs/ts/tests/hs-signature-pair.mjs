// Lane hs-signature-pair (design/hs-signature-pair.md): per-side inputs across a changed signature. Lane B draws one
// input from the candidate's declaration; when the two declarations' parameter lists differ, the parent's arguments are
// derived from it by name (exec/gen.mjs signatureMap, parentDraws, mappedArgs; exec/run.mjs sideSignature).
// 1. the map: by name, an object pattern by its keys, a rename at one position, a parameter only the parent declares
//    drawn, a rest parameter elsewhere not total, the same list no map;
// 2. pair signature_pair_later_edit (a constructor whose parent takes one more parameter first, and a listener whose
//    planted edit drops a call): every witness stands at the edit's hunk, none at the parent's first use of a shifted
//    argument (`probe.register`, parent line 14), and the record names the map;
// 3. a parameter only the parent declares with a type the program cannot resolve: the map is not total, the record says
//    why, and the parent takes the candidate's arguments by position as before.
// --break: LEAN_BREAK=hs-signature-pair on every run: part 2 fails (exit 1).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, ...(BREAK ? ['hs-signature-pair'] : [])].filter(Boolean).join(',') };
const { signatureMap } = await import('../exec/gen.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-signature-pair-'));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`hs-signature-pair: FAIL ${m}`); process.exit(1); } checks++; };
const form = (text, o = {}) => ({ name: /^[A-Za-z_$][\w$]*$/.test(text) ? text : null, keys: o.keys ?? null, optional: !!o.optional, rest: !!o.rest, type: o.type ?? null, text });
const J = JSON.stringify;

// 1. the map
{
  ok(signatureMap([form('a'), form('b')], [form('a'), form('b')]) === null, 'the same list: no map');
  ok(signatureMap([form('a', { type: 'number' }), form('b', { type: 'number' })], [form('b', { type: 'number' }), form('a', { type: 'number' })]) === null, 'a swap of two same-typed names: by position, a caller\'s view (design/rename-interface.md)');
  ok(signatureMap([form('qty', { type: 'number' })], [form('qty', { type: 'number' }), form('note', { optional: true, type: 'string' })]) === null, 'an optional parameter added at the end: by position');
  const r = signatureMap([form('count', { type: 'number' }), form('label', { type: 'string' })], [form('label', { type: 'string' }), form('count', { type: 'number' }), form('note', { optional: true, type: 'string' })]);
  ok(r.total && J(r.map.map((m) => m.from)) === '[1,0]' && J(r.dropped) === '["note"]', `reordered across types: by name (${J(r)})`);
  const p = signatureMap([form('tag', { type: 'string' }), form('xs', { type: 'number[]' }), form('k', { type: 'number' })], [form('xs', { type: 'number[]' }), form('k', { type: 'number' })]);
  ok(p.total && p.map[0].drawn && p.map[0].from === null && p.map[1].from === 0 && p.map[2].from === 1, `a parameter only the parent declares is drawn (${J(p)})`);
  const k = signatureMap([form('{ name, sep }', { keys: ['name', 'sep'] })], [form('prefix'), form('{ name }', { keys: ['name'] })]);
  ok(k.total && k.map[0].from === 1 && J(k.map[0].keys) === '["sep"]', `an object pattern by its keys, the parent's own key drawn (${J(k)})`);
  const n = signatureMap([form('a', { type: 'number' }), form('x', { type: 'string' })], [form('b', { type: 'Date' }), form('a', { type: 'number' }), form('y', { type: 'string' })]);
  ok(n.total && n.map[0].from === 1 && n.map[1].from === 2 && n.map[1].by === 'position (renamed)', `a rename at one position with the same written type (${J(n)})`);
  const t = signatureMap([form('a', { type: 'number' }), form('x', { type: 'string' })], [form('b', { type: 'Date' }), form('a', { type: 'number' }), form('y', { type: 'Date' })]);
  ok(t.total && t.map[1].drawn, `another written type is no rename: drawn (${J(t)})`);
  const s = signatureMap([form('a'), form('xs', { rest: true })], [form('xs', { rest: true })]);
  ok(!s.total && /rest parameter/.test(s.why), `a rest parameter at another position: not total (${J(s)})`);
}

// lane B on a pair folder's files: the result
let runs = 0;
const laneB = (parent, candidate, unit) => {
  const d = path.join(tmp, String(runs++)); fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, 'parent.ts'), parent); fs.writeFileSync(path.join(d, 'candidate.ts'), candidate);
  const out = path.join(d, 'out.json');
  const r = spawnSync('node', [path.join(here, '../exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--no-project', '--out', out], { env, encoding: 'utf8' });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return { verdict: 'no result', stderr: String(r.stderr).slice(-400) }; }
};
const pair = (name) => ['parent.ts', 'candidate.ts'].map((f) => fs.readFileSync(path.join(here, 'pairs', name, f), 'utf8'));

// 2. the later edit
{
  const [P, C] = pair('signature_pair_later_edit');
  const r = laneB(P, C, 'Service.constructor');
  const lines = (r.witnesses ?? []).map((w) => w.where?.lines?.parent?.start ?? null);
  ok(r.verdict === 'WITNESS', `later edit: WITNESS (${r.verdict} ${r.reason ?? r.stderr ?? ''})`);
  ok(!lines.includes(14), `later edit: no witness at the parent's first use of a shifted argument, line 14 (parent lines ${J(lines)})`);
  ok(lines.includes(16), `later edit: a witness at the edit's statement, parent line 16 (parent lines ${J(lines)})`);
  ok((r.witnesses ?? []).every((w) => w.where?.hunk?.id === 1), `later edit: every witness attributed to the edit's hunk (${J((r.witnesses ?? []).map((w) => w.where?.hunk?.id ?? null))})`);
  const sig = r.bound?.signature;
  ok(sig?.total && sig.parameters[0].drawn && J(sig.parameters.slice(1).map((p) => p.from)) === '[0,1,2]', `later edit: the record names the map (${J(sig)})`);
}

// 3. not total: a parameter only the parent declares, of a type the program cannot resolve
{
  const P = 'export function f(probe: Missing, x: number): number { return x + 1; }\n', C = 'export function f(x: number): number { return x + 1; }\n';
  const r = laneB(P, C, 'f'), sig = r.bound?.signature;
  ok(sig && sig.total === false && /no type lean can draw/.test(sig.why ?? '') && /by position/.test(sig.comparison), `an unresolved parent-only type: not total, by position as before (${J(sig)})`);
}
// 4. the verdict: a withheld lemma whose interface difference is the parameters' alone, lane B's witness on the total
// map answers it (pair signature_pair_swap_witness); under hs-signature-pair-verdict ASK:interface as before
{
  const [P, C] = pair('signature_pair_swap_witness');
  const d = path.join(tmp, 'check'); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'parent.ts'), P); fs.writeFileSync(path.join(d, 'candidate.ts'), C);
  const verdict = (extra) => { const out = path.join(d, `out${extra}.json`); spawnSync('node', [path.join(here, '../check.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'bump', '--n', '30', '--no-project', '--dafny-seconds', '30', '--out', out], { env: { ...env, LEAN_BREAK: [env.LEAN_BREAK, extra].filter(Boolean).join(',') }, encoding: 'utf8' }); try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return {}; } };
  const r = verdict('');
  ok(r.verdict === 'WITNESS' && r.certificate?.lanes?.A?.verdict === 'ASK:interface' && r.certificate?.signature?.total && (r.witnesses ?? r.certificate?.lanes?.B?.witnesses ?? [])[0]?.where?.lines?.candidate?.start === 4, `swap: WITNESS at line 4 with lane A's reading and the map (${r.verdict} ${r.reason ?? ''})`);
  const v = verdict('hs-signature-pair-verdict');
  ok(v.verdict === 'ASK' && /interface/.test(v.reason ?? ''), `swap under hs-signature-pair-verdict: ASK:interface (${v.verdict})`);
}
console.log(`hs-signature-pair: ${checks} checks pass${BREAK ? ' (under --break: this is a failure of the break)' : ''}`);
