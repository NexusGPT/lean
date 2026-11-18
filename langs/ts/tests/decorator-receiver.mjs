// (lane m-merge-lean, design/decorator-receiver.md) lean's written stand-in answers a call with nothing only where a
// decorate helper makes it: a plain call, no receiver (TypeScript's __decorate calls `d(target)` and `d(target, key, desc)`).
// A call the program makes on a member of the stand-in has the stand-in as its receiver and answers a handle, as lean's
// own world does (fake.mjs): a container's `get(Service)` read at load (`Container.get(GlobalConfig).endpoints.rest`)
// answered undefined, and the runner's load threw ("Cannot read properties of undefined").
// Shapes cut from the real loads read on machine 1 (out/prop/standin2.txt).
// `node tests/decorator-receiver.mjs` passes; `--break` (LEAN_BREAK=decorator-receiver) must fail.
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'decorator-receiver'].filter(Boolean).join(',');
const { handleStub } = await import('../exec/new-test.mjs');
let checks = 0, failed = 0;
const ok = (c, m) => { if (c) checks++; else { failed++; console.log(`decorator-receiver: FAIL ${m}`); } };
const attempt = (f) => { try { return { v: f() }; } catch (e) { return { e: String(e?.message ?? e) }; } };
async function moduleOf(text, D) {
  let factory = null;
  const api = { mock: (_s, f) => { factory = f; }, fn: () => function () {}, importActual: async () => ({}), requireActual: () => ({}) };
  new Function(D, text)(api);
  return await factory();
}
// TypeScript's own helper, as it calls decorators (experimentalDecorators): each decorator as a plain call
function decorate(decorators, target, key, desc) { let c = arguments.length, r = c < 3 ? target : desc === null ? (desc = Object.getOwnPropertyDescriptor(target, key)) : desc; for (let i = decorators.length - 1; i >= 0; i--) { const d = decorators[i]; if (d) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r; } if (c > 3 && r) Object.defineProperty(target, key, r); return r; }
for (const [D, coerced] of [['vi', []], ['jest', []], ['vi', [{ path: 'module:pkg.Container', via: 'toPrimitive', returns: 's' }]]]) {
  const tag = `${D}${coerced.length ? ' (load coercions)' : ''}`;
  const mod = await moduleOf(handleStub('pkg', new Set(['Container', 'Injectable', 'Column', 'Reflector']), new Set(), D, false, false, [], false, false, coerced), D);
  class GlobalConfig { constructor() { this.x = 1; } }
  // a container's get handed a class, read on at load
  const got = attempt(() => mod.Container.get(GlobalConfig).endpoints.rest);
  ok(!got.e, `${tag}: a member call handed a class answers a handle the load reads on (${got.e ?? 'ok'})`);
  // the decorators themselves, called by the helper with no receiver, still answer nothing
  class T { m() { return 2; } static s() { return 3; } }
  const d = attempt(() => decorate([mod.Injectable], T));
  const b = attempt(() => decorate([mod.Column], T.prototype, 'm', Object.getOwnPropertyDescriptor(T.prototype, 'm')));
  const c = attempt(() => decorate([mod.Column], T, 's', Object.getOwnPropertyDescriptor(T, 's')));
  ok(!d.e && !b.e && !c.e && d.v === T && T.prototype.m() === 2 && T.s() === 3, `${tag}: a class and its members decorated by the helper stay as written (${d.e ?? b.e ?? c.e ?? (d.v === T ? 'ok' : 'the class was replaced')})`);
  // a decorator factory's product, applied by the helper with no receiver, answers nothing too
  const f = attempt(() => decorate([mod.Injectable()], T));
  ok(!f.e && f.v === T, `${tag}: a factory's decorator applied by the helper keeps the class (${f.e ?? (f.v === T ? 'ok' : 'replaced')})`);
}
if (failed) { console.log(`decorator-receiver: ${failed} check(s) failed, ${checks} pass`); process.exit(1); }
console.log(`decorator-receiver: ${checks} checks pass`);
