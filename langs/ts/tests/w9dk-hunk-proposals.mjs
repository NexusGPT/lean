// Lane w9dk-hunk-proposals (design/w9dk-hunk-proposals.md): inputs proposed from what a changed hunk's two sides
// disagree on, so the search can witness the hunk itself.
// 1. search.mjs searchPlan (exec/hunk-proposals.mjs): the proposals of each changed form, on the input path it reads:
//    each pair evaluated with the language's operators over its forms' values: `||` against `??` (the present falsy
//    values), a default parameter (absent), `> 10` against `>= 10` (10), a loop bound over `.length` (lengths 0, 1, 2), a conversion (its family's
//    values), through a destructured parameter and a local; an expression both sides hold proposes nothing; at most
//    HUNK_PROPOSALS per hunk.
//    Two functions of the language over one read (Number.isInteger against Number.isSafeInteger, parseInt against Number)
//    propose the values they answer differently, evaluated with the functions themselves.
// 2. search.mjs changesOf: a proposal is a change at PROPOSAL_TIER on its leaf, only where the declared type admits it;
//    the absent value deletes an optional key.
// 3. search.mjs searchInputs: the draws reach every target; the proposals are tried on the inputs that ran their hunk
//    (at most PROPOSAL_INPUTS each) before the search stops, and one of them is the witness.
// 4. the pair hunk_proposals through exec/run.mjs: probeDefaults' first hunk has its own witness at `data.port = 0`;
//    portFields (that hunk alone) is WITNESS; under the break the first hunk is `reached, no difference within the
//    bound` and portFields PASS-bounded.
// --break: LEAN_BREAK=w9dk-hunk-proposals on every run: parts 1, 3 and 4 fail.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const MINE = ['w9dk-hunk-proposals'];
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...MINE].filter(Boolean).join(',');
const { searchPlan, changesOf, searchInputs, PROPOSAL_TIER, PROPOSAL_INPUTS } = await import('../exec/search.mjs');
const { HUNK_PROPOSALS, ABSENT } = await import('../exec/hunk-proposals.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9dk-'));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`w9dk-hunk-proposals: FAIL ${m}`); process.exit(1); } checks++; };
const show = (ps) => JSON.stringify(ps.map((p) => [p.hunk, p.at, p.value === ABSENT ? 'absent' : typeof p.value === 'number' && !Number.isFinite(p.value) ? String(p.value) : p.value, p.form]));
const planOf = (parentText, candidateText, unit) => {
  const P = path.join(tmp, `${unit}-parent.ts`), C = path.join(tmp, `${unit}-candidate.ts`);
  fs.writeFileSync(P, parentText); fs.writeFileSync(C, candidateText);
  return searchPlan(P, C, unit, (f) => fs.readFileSync(f, 'utf8'));
};
const at = (ps, a) => ps.filter((p) => JSON.stringify(p.at) === JSON.stringify(a));

// 1. the proposals of each form
{
  const parent = [
    'export function f({ data = null, mode = "a" }: { data?: { port?: number; tags?: string[]; size?: string } | null; mode?: string }, limit: number, strict: boolean = false) {',
    '  const d = data;',
    '  const port = data?.port || 80;',
    '  let n = 0;',
    '  for (let i = 0; i < (d?.tags ?? []).length; i++) n++;',
    '  n *= 2;',
    '  if (limit > 10) n += 1;',
    '  n *= 2;',
    '  const size = parseInt(d?.size ?? "0", 10);',
    '  return [port, n, size, strict, mode];',
    '}', ''].join('\n');
  const candidate = parent.replace('data?.port || 80', 'data?.port ?? 80').replace('strict: boolean = false', 'strict: boolean = true').replace('limit > 10', 'limit >= 10').replace('i < (d?.tags ?? []).length', 'i <= (d?.tags ?? []).length').replace('parseInt(d?.size ?? "0", 10)', 'Number(d?.size ?? "0")');
  const plan = planOf(parent, candidate, 'f'), ps = plan.literals.proposals ?? [];
  const port = at(ps, [0, 'data', 'port']);
  ok(show(port) === show([0, '', false, NaN].map((value) => ({ hunk: port[0]?.hunk, at: [0, 'data', 'port'], value, form: 'default' }))) && port.every((p) => p.paired), `\`||\` against \`??\`, evaluated: data.port (arg0.data.port) present and falsy, never absent or null, on which both give the default (${show(port)})`);
  const strict = at(ps, [2]);
  ok(strict.length === 1 && strict[0].value === ABSENT, `a changed default parameter, evaluated: the parameter absent alone (a passed value is the same on both sides) (${show(strict)})`);
  const limit = at(ps, [1]);
  ok(limit.length === 1 && limit[0].value === 10 && limit[0].form === 'boundary', `\`limit > 10\` against \`limit >= 10\`, evaluated over 10, 9, 11: the equal case alone (${show(limit)})`);
  const tags = at(ps, [0, 'data', 'tags']);
  ok(tags.length === 0, 'a read through `??` with a list default is not a member chain: no proposal on data.tags');
  const size = at(ps, [0, 'data', 'size']);
  ok(size.some((p) => p.value === '1e3') && size.some((p) => p.value === '12px') && size.every((p) => p.form === 'conversion parse' && !Object.is(parseInt(p.value, 10), Number(p.value))), `a changed conversion through a local alias (d = data): the parse family's texts on which parseInt(s, 10) and Number(s) differ, '1e3' among them (${show(size)})`);
  const perHunk = new Map(); for (const p of ps) perHunk.set(p.hunk, (perHunk.get(p.hunk) ?? 0) + 1);
  ok([...perHunk.values()].every((k) => k <= HUNK_PROPOSALS) && perHunk.size === 4, `at most ${HUNK_PROPOSALS} per hunk; four of the five hunks propose (the loop over a `??` list is no member chain) (${JSON.stringify([...perHunk])})`);
  ok(ps.every((p) => Array.isArray(p.targets)), 'each proposal carries the targets of its hunk');
  const loop = planOf('export function g(xs: number[]) {\n  let s = 0;\n  for (let i = 0; i < xs.length; i++) s += xs[i] ?? 1;\n  return s;\n}\n', 'export function g(xs: number[]) {\n  let s = 0;\n  for (let i = 0; i <= xs.length; i++) s += xs[i] ?? 1;\n  return s;\n}\n', 'g');
  const lens = (loop.literals.proposals ?? []).filter((p) => JSON.stringify(p.at) === '[0]').map((p) => p.value?.length);
  ok(JSON.stringify(lens) === '[0,1,2]', `a loop bound over xs.length: lengths 0, 1, 2 (${JSON.stringify(lens)})`);
  const tests = planOf('export function t(id: number) {\n  return Number.isInteger(id) ? 1 : 0;\n}\n', 'export function t(id: number) {\n  return Number.isSafeInteger(id) ? 1 : 0;\n}\n', 't').literals.proposals ?? [];
  ok(tests.length > 0 && tests.length <= HUNK_PROPOSALS && tests.every((p) => Number.isInteger(p.value) !== Number.isSafeInteger(p.value)) && tests.some((p) => p.value === 2 ** 53), `two tests of the language over one read: only the values they answer differently, 2^53 among them (${show(tests)})`);
  const lone = planOf('export function a(x: number) {\n  return x;\n}\n', 'export function a(x: number) {\n  return Math.abs(x);\n}\n', 'a').literals.proposals ?? [];
  ok(lone.length === 0, `a function of the language with nothing on the other side to differ from proposes nothing (${show(lone)})`);
  const same = planOf('export function h(a: number) {\n  const k = a || 1;\n  return k + 1;\n}\n', 'export function h(a: number) {\n  const k = a || 1;\n  return k + 2;\n}\n', 'h');
  ok(at(same.literals.proposals ?? [], [0]).every((p) => p.form !== 'default'), `an expression both sides hold proposes nothing (${show(same.literals.proposals ?? [])})`);
}

// 2. changesOf: a proposal on its leaf, at PROPOSAL_TIER, as the declared type admits
{
  const num = { kind: 'number' }, rec = { kind: 'record', fields: { port: { spec: num, optional: true } } };
  const params = [{ name: 'o', optional: false, spec: rec }];
  const lits = { strings: [], numbers: [], proposals: [{ hunk: 0, at: [0, 'port'], value: ABSENT, form: 'default', targets: [] }, { hunk: 0, at: [0, 'port'], value: 0, form: 'default', targets: [] }, { hunk: 0, at: [0, 'port'], value: '', form: 'default', targets: [] }] };
  const cs = changesOf([{ port: 5 }], params, {}, lits).filter((c) => c.proposal);
  ok(cs.length === 2 && cs.every((c) => c.tier === PROPOSAL_TIER) && cs.some((c) => c.op === 'delete') && cs.some((c) => c.op === 'set' && c.value === 0), `the absent value deletes the optional key, 0 is set, '' is refused by the type (${JSON.stringify(cs)})`);
}

// 3. searchInputs: the proposals before the stop
{
  const start = [{ input: 0, hits: new Set(['C:s0']) }, { input: 1, hits: new Set(['C:s0']) }];
  const proposal = { hunk: 0, form: 'default', targets: ['C:s0'] };
  const changes = async () => [{ at: [0, 'port'], op: 'set', value: 7, tier: 1 }, { at: [0, 'port'], op: 'set', value: 0, tier: PROPOSAL_TIER, proposal }];
  const ran = [];
  const run = async (recipe) => { ran.push(recipe.changes.map((c) => c.value)); return recipe.changes.some((c) => c.value === 0) ? { status: 'diff', hits: new Set(['C:s0']) } : { status: 'equal', hits: new Set(['C:s0']) }; };
  const r = await searchInputs({ seed: 1, targets: ['C:s0'], start, run, changes, maxInputs: 30, maxMs: 30000, proposed: [{ hunk: 0, at: [0, 'port'], value: 0, targets: ['C:s0'] }] });
  ok(r.stop === 'divergence' && r.witness && r.proposals?.witness?.hunk === 0 && ran.length === 1 && ran[0][0] === 0, `every target reached by the draws: the proposal is tried first and is the witness (${JSON.stringify({ stop: r.stop, ran, proposals: r.proposals })})`);
  const none = async () => [{ at: [0, 'port'], op: 'set', value: 1, tier: PROPOSAL_TIER, proposal }];
  ran.length = 0;
  const r2 = await searchInputs({ seed: 1, targets: ['C:s0'], start: [...start, { input: 2, hits: new Set(['C:s0']) }, { input: 3, hits: new Set() }], run, changes: none, maxInputs: 30, maxMs: 30000, proposed: [{ hunk: 0, at: [0, 'port'], value: 1, targets: ['C:s0'] }] });
  ok(r2.stop === 'every target branch reached by the draws' && r2.proposals?.tried === PROPOSAL_INPUTS, `a proposal no input separates is tried on ${PROPOSAL_INPUTS} inputs that ran its hunk, then the search stops as before (${JSON.stringify({ stop: r2.stop, ran, proposals: r2.proposals })})`);
}

// 4. the pair
const node = (args, extra = {}) => { const r = spawnSync('node', args, { encoding: 'utf8', env: { ...process.env, ...extra }, maxBuffer: 1 << 26 }); if (r.status !== 0) throw new Error(`${args.join(' ')}: exit ${r.status}: ${(r.stderr || '').slice(-400)}`); return r; };
const runUnit = (unit) => {
  const d = path.join(here, 'pairs', 'hunk_proposals'), out = path.join(tmp, `${unit}.json`);
  node([path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--seed', '1', '--no-project', '--out', out]);
  return JSON.parse(fs.readFileSync(out, 'utf8'));
};
const hunkAt = (r, line) => (r.bound?.hunks ?? []).find((h) => h.lines.candidate && h.lines.candidate[0] === line) ?? null;
{
  const r = runUnit('probeDefaults'), first = hunkAt(r, 13), second = hunkAt(r, 15);
  ok(r.verdict === 'WITNESS' && second?.verdict === 'witness', `probeDefaults: WITNESS, the label's hunk witnessed (${r.verdict}, ${JSON.stringify(r.bound.hunks?.map((h) => [h.lines.candidate, h.verdict]))})`);
  ok(first?.verdict === 'witness' && JSON.stringify(first.inputs.witnesses ?? []).includes('arg0.data.port set 0'), `probeDefaults: the first hunk has its own witness at data.port = 0 (${JSON.stringify(first)})`);
  const w = (r.witnesses ?? []).find((x) => x.where?.hunk?.lines?.candidate?.[0] === 13);
  ok(w && JSON.stringify(w.parent).includes('"port":80') && JSON.stringify(w.candidate).includes('"port":0'), `probeDefaults: the parent's port is the default 80, the candidate's the 0 it was given (${JSON.stringify([w?.parent, w?.candidate]).slice(0, 300)})`);
  const alone = runUnit('portFields');
  ok(alone.verdict === 'WITNESS' && JSON.stringify(alone.witnesses?.[0]?.input ?? '').includes('arg0.data.port set 0'), `portFields (the first hunk alone): WITNESS at data.port = 0 (${alone.verdict}, ${JSON.stringify(alone.witnesses?.[0]?.input)})`);
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`w9dk-hunk-proposals: ${checks} checks pass${BREAK ? ' (under --break: a mechanism is not load-bearing)' : ''}`);
