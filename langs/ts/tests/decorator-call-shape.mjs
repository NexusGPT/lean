// (m-hard-ask, design/decorator-call-shape.md) lean's written stand-in answers a call with nothing only where the call is a
// decorator's: a class handed alone, or a decorated member's target (a class's prototype or the class itself) with the
// member's key and, at most, its property descriptor (TypeScript's __decorate calls it so). Any other call answers a
// handle, as lean's handle does: a tagged template (its strings array and a string value: `sql\`...${x}\`.as(...)`) and a
// decorator factory handed an options object and a string (`@Endpoint({ ... }, 'v1')`) were read as decorator calls and
// answered undefined ("Cannot read properties of undefined (reading 'as')", "decorator is not a function").
// `node tests/decorator-call-shape.mjs` passes; `--break` (LEAN_BREAK=decorator-call-shape) must fail.
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'decorator-call-shape'].filter(Boolean).join(',');
const { handleStub } = await import('../exec/new-test.mjs');
let checks = 0, failed = 0;
const ok = (c, m) => { if (c) checks++; else { failed++; console.log(`decorator-call-shape: FAIL ${m}`); } };
const attempt = (f) => { try { return { v: f() }; } catch (e) { return { e: String(e?.message ?? e) }; } };
async function moduleOf(text, D) {
  let factory = null;
  const api = { mock: (_s, f) => { factory = f; }, fn: () => function () {}, importActual: async () => ({}), requireActual: () => ({}) };
  new Function(D, text)(api);
  return await factory();
}
// TypeScript's own helper, as it calls decorators (experimentalDecorators)
function decorate(decorators, target, key, desc) { let c = arguments.length, r = c < 3 ? target : desc === null ? (desc = Object.getOwnPropertyDescriptor(target, key)) : desc; for (let i = decorators.length - 1; i >= 0; i--) { const d = decorators[i]; if (typeof d !== 'function') throw new TypeError('decorator is not a function'); r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r; } return c > 3 && r && Object.defineProperty(target, key, r), r; }
for (const [D, coerced] of [['vi', []], ['jest', []], ['vi', [{ path: 'module:pkg.sql', via: 'toPrimitive', returns: 's' }]]]) {
  const tag = `${D}${coerced.length ? ' (load coercions)' : ''}`;
  const mod = await moduleOf(handleStub('pkg', new Set(['sql', 'Endpoint', 'Column', 'Injectable']), new Set(), D, false, false, [], false, false, coerced), D);
  // a tagged template: its first argument is the strings array, the second a value
  const tpl = attempt(() => mod.sql`lower(${'name'}) %> ${'q'}`.as('score'));
  ok(tpl.v !== undefined, `${tag}: a tagged template answers a handle (${tpl.e ?? typeof tpl.v})`);
  // a decorator factory handed an options object and a string, then applied to a member
  class S { m() { return 1; } }
  const fac = attempt(() => decorate([mod.Endpoint({ summary: 'x' }, 'v1')], S.prototype, 'm', Object.getOwnPropertyDescriptor(S.prototype, 'm')));
  ok(!fac.e && typeof S.prototype.m === 'function' && S.prototype.m() === 1, `${tag}: a factory handed an options object and a string hands a decorator, the method stays (${fac.e ?? typeof S.prototype.m})`);
  // the decorator calls themselves still answer nothing: a member with and without its descriptor, a static member, a class
  class T { m() { return 2; } static s() { return 3; } }
  const a = attempt(() => decorate([mod.Column], T.prototype, 'p', void 0));
  const b = attempt(() => decorate([mod.Column], T.prototype, 'm', Object.getOwnPropertyDescriptor(T.prototype, 'm')));
  const c = attempt(() => decorate([mod.Column], T, 's', Object.getOwnPropertyDescriptor(T, 's')));
  const d = attempt(() => decorate([mod.Injectable], T));
  ok(!a.e && !b.e && !c.e && d.v === T && T.prototype.m() === 2 && T.s() === 3, `${tag}: a decorator applied to a member, a static member and a class answers nothing (${a.e ?? b.e ?? c.e ?? (d.v === T ? 'ok' : 'the class was replaced')})`);
  // a call with a target-like object, a key and a third value that is no descriptor is a call, not a decorator's
  const e = attempt(() => mod.Column(T.prototype, 'k', 5));
  ok(e.v !== undefined, `${tag}: a call whose third argument is no descriptor answers a handle (${e.e ?? typeof e.v})`);
}
if (failed) { console.log(`decorator-call-shape: ${failed} check(s) failed, ${checks} pass`); process.exit(1); }
console.log(`decorator-call-shape: ${checks} checks pass`);
