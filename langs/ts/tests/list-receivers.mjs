// (the lead, design/list-receivers.md) THE RECEIVER OF A LIST METHOD THAT TAKES A CALLBACK IS A LIST, AND THE NAMES
// ITS CALLBACK UNPACKS ARE MEMBERS OF ITS ELEMENTS. Pairs (tests/fixtures/list-receivers, unit
// `ImportOrchestrator.apply`): the changed statement is the body of a loop over what a function of another file
// returns; that function keeps a requirement of the input when a list of a stand-in's answer holds its id, and reads
// the requirement's consumers in a third file. The input's types are not read whole: `usedBy` is drawn a plain record.
//   join_filter         the third file filters by `({ kind }) => kind === 'workflow'` (a pattern parameter)
//   join_filter_member  the same filter written `(c) => c.kind === 'workflow'` (a member read)
//   join_no_filter      no filter: a `.map` alone
// Without the rule every run that gets as far ends on "filter is not a function" or "map is not a function": no input
// completes the body. With it the place takes a list, its element the compared member: WITNESS.
//   node tests/list-receivers.mjs            green
//   node tests/list-receivers.mjs --break    LEAN_BREAK=list-receivers (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'list-receivers'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/list-receivers/', import.meta.url));
const pair = async (name) => {
  const f = await check({unit: 'ImportOrchestrator.apply', parent: path.join(here, name, 'parent.ts'), candidate: path.join(here, name, 'candidate.ts'), n: 30, seed: 1, project: false});
  const w = f.witness ?? null;
  return {verdict: f.verdict, reason: String(f.reason ?? f.certificate?.lanes?.B?.reason ?? '').slice(0, 140), source: w?.input?.source ?? null, changes: JSON.stringify(w?.input?.changes ?? null).slice(0, 1200),
    parent: JSON.stringify(w?.where?.parent?.returned ?? null).slice(0, 160), candidate: JSON.stringify(w?.where?.candidate?.returned ?? null).slice(0, 160)};
};
const said = (r) => JSON.stringify(r).slice(0, 520);
for (const name of ['join_filter', 'join_filter_member']) {
  const r = await pair(name);
  ok(r.verdict === 'WITNESS', `${name}: the loop body is reached and differs (${said(r)})`);
  ok(/incomplete-credential/.test(r.parent) && /missing-node-type/.test(r.candidate), `${name}: the two results differ by the changed text (${said(r)})`);
  ok(r.source === 'search' && /usedBy/.test(r.changes) && /workflow/.test(r.changes), `${name}: the recipe gives the place a list and its element the compared member (${said(r)})`);
}
// (the absent receiver) wide_absent: the input is wide and the element type of its list is not readable (a type-only
// import of a module the pair does not hold): the element is drawn `{}`, its id is met by the lookup, and the third
// file's `requirement.usedBy.filter(...)` reads a member the element does not hold
{ const r = await pair('wide_absent');
  ok(r.verdict === 'WITNESS', `wide_absent: the loop body is reached and differs (${said(r)})`);
  ok(/incomplete-credential/.test(r.parent) && /missing-node-type/.test(r.candidate), `wide_absent: the two results differ by the changed text (${said(r)})`);
  ok(r.source === 'search' && /usedBy set \[\{\}\]/.test(r.changes), `wide_absent: the recipe gives the absent member a list (${said(r)})`); }
// (repair-steps, design/list-receivers.md "A repair is a step") wide_absent_met: as wide_absent, and the unit reads its own
// consumers through the same third-file function before the loop: the site is read on every run, so the try that
// passes the lookup and throws on the absent member reads no new site
{ const r = await pair('wide_absent_met');
  ok(r.verdict === 'WITNESS' && /incomplete-credential/.test(r.parent) && /missing-node-type/.test(r.candidate), `wide_absent_met: the loop body is reached and differs (${said(r)})`);
  ok(r.source === 'search' && /requirements\[0\]\.usedBy set \[\{\}\]/.test(r.changes), `wide_absent_met: the recipe gives the element's absent member a list (${said(r)})`); }
{ const r = await pair('join_no_filter'); ok(r.verdict === 'WITNESS' && /incomplete-credential/.test(r.parent) && /missing-node-type/.test(r.candidate), `join_no_filter: reached and differs, with or without the rule (${said(r)})`); }
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`list-receivers: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break list-receivers: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
