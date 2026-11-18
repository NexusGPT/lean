// (lane m-merge-lean, design/extend-member.md) a member of a replaced module that a case drives a static of (an object of
// mocks below an export: `NotFoundError.isDefinedAndNotNull`) is also a class the unit's module graph extends or constructs
// at load (`class ProjectNotFoundError extends NotFoundError`, `new NotFoundError(...)`). lean's own fake of the export is a
// callable fake, so lean's run went on; the written member was a plain object, and the runner's load threw "Class extends
// value #<Object> is not a constructor or null". Shape cut from a stored written test of the whole pass.
// `node tests/extend-member.mjs` passes; `--break` (LEAN_BREAK=extend-member) must fail.
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'extend-member'].filter(Boolean).join(',');
const { handleStub } = await import('../exec/new-test.mjs');
let checks = 0, failed = 0;
const ok = (c, m) => { if (c) checks++; else { failed++; console.log(`extend-member: FAIL ${m}`); } };
const attempt = (f) => { try { return { v: f() }; } catch (e) { return { e: String(e?.message ?? e) }; } };
async function moduleOf(text, D) {
  let factory = null;
  const mocks = [];
  const fn = () => { const f = function (...a) { f.calls.push(a); }; f.calls = []; mocks.push(f); return f; };
  const api = { mock: (_s, f) => { factory = f; }, fn, importActual: async () => ({}), requireActual: () => ({}) };
  new Function(D, text)(api);
  return await factory();
}
for (const [D, typed] of [['vi', false], ['jest', false]]) {
  const mod = await moduleOf(handleStub('pkg', new Set(['NotFoundError', 'BadRequestError']), new Set(['NotFoundError.isDefinedAndNotNull']), D, typed), D);
  const M = mod.NotFoundError;
  // the class the module graph extends at load, and its construction
  const ext = attempt(() => { class ProjectNotFoundError extends M { constructor(id) { super(`no project ${id}`); this.id = id; } } return new ProjectNotFoundError('p1'); });
  ok(!ext.e && ext.v.id === 'p1', `${D}: a class the load extends from the member constructs (${ext.e ?? 'ok'})`);
  const made = attempt(() => new M('x'));
  ok(!made.e && typeof made.v === 'object', `${D}: a new of the member at load gives an object (${made.e ?? typeof made.v})`);
  // the static the case drives is the same mock, and the member's own keys are the mocks only (a spread or Object.keys)
  const drive = attempt(() => { M.isDefinedAndNotNull(null, 'p1'); return M.isDefinedAndNotNull.calls.length; });
  ok(drive.v === 1, `${D}: the driven static is the case's mock (${drive.e ?? drive.v})`);
  ok(JSON.stringify(Object.keys(M)) === JSON.stringify(['isDefinedAndNotNull']), `${D}: the member's own keys are the mocks only (${JSON.stringify(Object.keys(M))})`);
  // every other member of it is the handle's, as before
  const other = attempt(() => M.somethingElse);
  ok(!other.e && other.v !== undefined, `${D}: another member of it is lean's handle (${other.e ?? typeof other.v})`);
}
if (failed) { console.log(`extend-member: ${failed} check(s) failed, ${checks} pass`); process.exit(1); }
console.log(`extend-member: ${checks} checks pass`);
