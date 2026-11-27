// The hunk pairs of a witnessed unit (lane hs-hunk-witness, design/hs-hunk-witness.md): a unit whose change is several
// hunks gets a decision per hunk. Lane B compares the parent with the head: on an input where two hunks both change what
// the unit does, the difference goes to one of them (exec/run.mjs attributionFor: its site's hunk, else the first hunk the
// input ran whose reversion changes the site), and a second behaviour change at another place of the same function gets
// no input of its own: a pull request's intended change is witnessed and a bug beside it in the function is not. For
// each hunk H the run's record leaves with no witness (bound.hunks, design/w9cw-hunk-witnesses.md), the question is
// asked on its own: lane B runs the head with H put back to its parent text (the other hunks as in the head) against
// the head. A difference there needs H, so its witness stands on H's lines (where.hunk, by `reversion`, pair `hunk`),
// with its own input and both outcomes: the head's, and the head's without H. pr.mjs runs the pairs after every unit of
// the run, on what the run's budget leaves (never on a unit's time not yet spent), at most HUNK_PAIRS a unit, each
// within HUNK_PAIR_SHARE of the unit's seconds. LEAN_BREAK=hs-hunk-witness: no hunk pair, as before.

export const HUNK_PAIRS = 4; // the hunk pairs of one unit at most (design/constants.md)
export const HUNK_PAIR_SHARE = 0.5; // a hunk pair's lane B bound, as a share of the unit's seconds

// a hunk's text with its comments and blanks taken out: two such texts equal change nothing a run can observe (a
// comment, a re-indented or re-wrapped line), so the hunk needs no pair (a string holding `//` is left as it is: a
// conservative reading that can only keep a pair, never drop one)
const bare = (lines) => lines.join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1').replace(/\s+/g, '');

// the hunks of a WITNESS row's unit with no witness of their own, each with the two texts it holds: from the run's record
// of its hunks (certificate.lanes.B.bound.hunks: lines, before, verdict), in the record's order, those whose texts
// differ past comments and blanks
export function openHunks(row, parentText, headText) {
  const hs = row?.certificate?.lanes?.B?.bound?.hunks;
  if (!Array.isArray(hs) || hs.length < 2) return [];
  const P = parentText.split('\n'), C = headText.split('\n'), out = [];
  for (const h of hs) {
    if (h.verdict === 'witness') continue;
    const [a, b] = h.lines?.candidate ?? [null, null], [c, d] = h.lines?.parent ?? [null, null];
    const head = a ? C.slice(a - 1, b) : [], parent = c ? P.slice(c - 1, d) : [];
    if (bare(head) === bare(parent)) continue;
    out.push(h);
  }
  return out;
}

// (the lead, design/drawn-apart.md "The hunks one by one") the hunks of a row whose two sides were drawn apart: the run's
// record of its hunks compared two inputs, so its verdicts say nothing. Every hunk whose texts differ past comments and
// blanks is asked on its own, one hunk being enough; those the record gave a witness come first (a difference at their
// own site is the likeliest to stand on one input), then the others, in the record's order
export function apartHunks(row, parentText, headText) {
  const hs = row?.certificate?.lanes?.B?.bound?.hunks;
  if (!Array.isArray(hs) || !hs.length) return [];
  const P = parentText.split('\n'), C = headText.split('\n'), out = [];
  for (const h of hs) {
    const [a, b] = h.lines?.candidate ?? [null, null], [c, d] = h.lines?.parent ?? [null, null];
    const head = a ? C.slice(a - 1, b) : [], parent = c ? P.slice(c - 1, d) : [];
    if (bare(head) !== bare(parent)) out.push(h);
  }
  return [...out.filter((h) => h.verdict === 'witness'), ...out.filter((h) => h.verdict !== 'witness')];
}

// the head with hunk h put back to its parent text: the head's lines before h, the parent's lines of h, the head's after
// (a hunk the head only adds to: its lines out; one the head only deletes: the parent's lines back before `before`)
export function revertedHead(parentText, headText, h) {
  const P = parentText.split('\n'), C = headText.split('\n');
  const before = h.before?.candidate ?? null;
  const [a, b] = h.lines?.candidate ?? [before, before - 1];
  return [...C.slice(0, a - 1), ...(h.lines?.parent ? P.slice(h.lines.parent[0] - 1, h.lines.parent[1]) : []), ...C.slice(b)].join('\n');
}

// a hunk pair's witness as the row keeps it: its where names the hunk (by `reversion`: putting the hunk back changes the
// observation on its input; pair `hunk`: the parent side of this witness is the head without the hunk) and the parent
// side's lines only where they are the parent's own (inside the hunk); elsewhere the reverted head's lines are the
// head's, which no reader of the parent's file should take for its lines
export function hunkWitness(w, h) {
  const where = { ...(w.where ?? {}) }, L = where.lines ? { ...where.lines } : null;
  const a = h.lines?.candidate?.[0] ?? h.before?.candidate ?? null, len = h.lines?.parent ? h.lines.parent[1] - h.lines.parent[0] + 1 : 0;
  if (L?.parent) {
    const line = L.parent.start ?? L.parent.line;
    if (a !== null && Number.isInteger(line) && line >= a && line < a + len) { const off = h.lines.parent[0] - a; L.parent = { ...L.parent, ...(L.parent.start !== undefined ? { start: L.parent.start + off } : {}), ...(L.parent.end !== undefined ? { end: L.parent.end + off } : {}), ...(L.parent.line !== undefined ? { line: L.parent.line + off } : {}) }; delete L.parent.file; }
    else delete L.parent;
  }
  if (L) where.lines = L;
  where.hunk = { lines: h.lines, ...(h.before?.parent || h.before?.candidate ? { before: h.before } : {}), by: 'reversion', pair: 'hunk' };
  return { ...w, where };
}

// a hunk pair's difference that is the reverted head failing to resolve a name (a ReferenceError, a SyntaxError the head
// does not throw): the hunk declares a name the other hunks use, so putting it back alone breaks the code and says
// nothing of what the hunk itself changes (exec/run.mjs causeByReversion's `needed`, the same reading)
const BROKEN = ['ReferenceError', 'SyntaxError'];
const errorsIn = (v, name) => (JSON.stringify(v ?? null).match(new RegExp(`"\\$error":"${name}"`, 'g')) ?? []).length;
// read over the witness's whole observation of each side (w.parent, w.candidate: its outcome, trace and heap), not the
// first difference alone: a reverted head that throws at the declaration's first use may first differ at a call it no
// longer makes (a trace event), the ReferenceError only in its outcome (three.js#34532~h1's `let morphAttributesCount`)
export const brokenRevert = (w) => BROKEN.some((name) => errorsIn([w?.parent, w?.where?.parent], name) > errorsIn([w?.candidate, w?.where?.candidate], name));

// the witness of a hunk pair's WITNESS run the row keeps: of those whose reverted side did not break (brokenRevert), one
// whose candidate line lies in the hunk, else the first; none when every one broke (the pair's verdict is `needed`)
export function pickWitness(witnesses, h) {
  const ok = witnesses.filter((w) => !brokenRevert(w));
  const [a, b] = h.lines?.candidate ?? [null, null];
  const inHunk = a !== null ? ok.find((w) => { const l = w.where?.lines?.candidate?.start ?? w.where?.lines?.candidate?.line; return Number.isInteger(l) && l >= a && l <= b; }) : null;
  return inHunk ?? ok[0] ?? null;
}
