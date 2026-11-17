// (lane r3-observed-two-form) the records a new unit's certificate must hold, as tests/run.mjs reads a pair's
// candidateOnly entry: `records`, each matching one record of the certificate's newUnit (every key listed, by value; a
// string inside a string), and `absent`, kinds no record may have.
//
// `orObserved` (the lead's observed-in-runner 42f43a21bd, design/observed-in-runner.md): a unit whose drawn calls no
// test can restate gets, where the refusal stood, a test observed in the repository's runner, whose `observed.instead`
// is the refusal it replaced, word for word (cut at 400 characters). An entry marked `orObserved` takes either form:
//   - the refusal, as written;
//   - the observed form: every proposed test is observed; each wanted new:coverage record of the test phase (or of no
//     phase) that no record matches is the refusal the test replaced, and every observed test's `instead` names its
//     reason (a string `orObserved` is the surface, for an entry whose wanted refusal names none); a wanted record that
//     a record still matches (the draw stage's) is read as written; `absent: ['new:proposed-test']` admits the observed
//     tests only.
// The other wanted records and absent kinds are read as before. strict (LEAN_BREAK=observed-in-runner, under which no
// observed test is written): the refusal form only.
// recordsMatch(want, recs, { strict }) -> { ok, missing, present, form: 'refusal' | 'observed' | null }
export function recordsMatch(want, recs, { strict = false } = {}) {
  const like = (w, r) => Object.entries(w).every(([k, v]) => JSON.stringify(r[k]) === JSON.stringify(v) || (typeof v === 'string' && typeof r[k] === 'string' && r[k].includes(v)) || (v && typeof v === 'object' && !Array.isArray(v) && r[k] && typeof r[k] === 'object' && like(v, r[k])));
  const missing = (want.records ?? []).filter((w) => !recs.some((r) => like(w, r)));
  const present = (want.absent ?? []).filter((k) => recs.some((r) => r.kind === k));
  if (!missing.length && !present.length) return { ok: true, missing, present, form: 'refusal' };
  if (strict || !want.orObserved) return { ok: false, missing, present, form: null };
  const tests = recs.filter((r) => r.kind === 'new:proposed-test');
  if (!tests.length || !tests.every((t) => t.observed && typeof t.observed.instead === 'string')) return { ok: false, missing, present, form: null };
  // the refusal records the observed test replaced: the wanted test-phase (or phaseless) new:coverage records no record
  // matches; each must be named by every observed test's `instead`, by its reason or, with none, by the entry's string
  const replaced = missing.filter((w) => w.kind === 'new:coverage' && (w.phase === undefined || w.phase === 'test'));
  if (replaced.some((w) => typeof w.reason !== 'string') && typeof want.orObserved !== 'string') return { ok: false, missing, present, form: null }; // nothing names the surface: no evidence of the same refusal
  const surfaces = [...replaced.filter((w) => typeof w.reason === 'string').map((w) => w.reason), ...(typeof want.orObserved === 'string' ? [want.orObserved] : [])];
  if (!tests.every((t) => surfaces.every((x) => t.observed.instead.includes(x)))) return { ok: false, missing, present, form: null };
  const stillMissing = missing.filter((w) => !replaced.includes(w));
  const stillPresent = present.filter((k) => k !== 'new:proposed-test');
  return { ok: !stillMissing.length && !stillPresent.length, missing: stillMissing, present: stillPresent, form: 'observed' };
}
// a surface changed by one name: the first `name` in backticks, else the word after `names`, `call` or `get`
export function mutateSurface(s) {
  if (/`[^`]+`/.test(s)) return s.replace(/`([^`]+)`/, '`$1_mutated`');
  return s.replace(/\b(names|call|get) (\S+)/, '$1 $2_mutated');
}
