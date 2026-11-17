// (m-hard-ask, design/handle-protocols.md) The stand-in a written test holds for a package answers the protocol reads lean's
// own handle answers (exec/fake.mjs: a callable handle's Symbol.toPrimitive gives a primitive, its Symbol.iterator a finite
// list), and a jest module stand-in says `__esModule`, so the CommonJS interop of the runner binds a default import to the
// default handle as lean's loader did. Each check runs the written factory text itself (exec/new-test.mjs handleStub):
// a coercion and a computed key give primitives, an iteration ends, `new` of a default import through babel's interop and
// TypeScript's works, the load-coercions primitive still comes first, and the typed text parses.
// `node tests/handle-protocols.mjs` passes; `--break` (LEAN_BREAK=handle-protocols) must fail.
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'handle-protocols'].filter(Boolean).join(',');
const { handleStub } = await import('../exec/new-test.mjs');
const { ts } = await import('../common.mjs'); // lean's own TypeScript (vendor/typescript)
let checks = 0, failed = 0;
const ok = (c, m) => { if (c) checks++; else { failed++; console.log(`handle-protocols: FAIL ${m}`); } };
const attempt = (f) => { try { return { v: f() }; } catch (e) { return { e: String(e?.message ?? e) }; } };
// the module a factory text returns, the runner's `vi` / `jest` reduced to what the factory calls
async function moduleOf(text, D) {
  let factory = null;
  const api = { mock: (_s, f) => { factory = f; }, fn: () => function () {}, importActual: async () => ({}), requireActual: () => ({}) };
  new Function(D, text)(api);
  return await factory();
}
const interopDefault = (o) => (o && o.__esModule ? o : { default: o }); // babel's interopRequireDefault, TypeScript's __importDefault
const interopStar = (o) => { if (o && o.__esModule) return o; const n = { default: o }; if (o != null) for (const k of Object.keys(o)) n[k] = o[k]; return n; }; // __importStar's shape
const names = new Set(['ATTR', 'LIST', 'Cache']);
for (const [D, virtual] of [['vi', false], ['jest', false], ['jest', true]]) {
  const tag = `${D}${virtual ? ' virtual' : ''}`;
  const text = handleStub('pkg', names, new Set(), D, false, false, [], virtual);
  const mod = await moduleOf(text, D);
  // C8: a coercion of a member handle, as a load does it (a template, a computed key, arithmetic)
  const tpl = attempt(() => `v${mod.ATTR}|x`), key = attempt(() => Object.keys({ [mod.ATTR]: 1, [mod.LIST]: 2 })), num = attempt(() => mod.ATTR + 1);
  ok(tpl.v !== undefined && typeof tpl.v === 'string', `${tag}: a template of a member gives a string (${tpl.e ?? tpl.v})`);
  ok(Array.isArray(key.v) && key.v.length === 2, `${tag}: two computed keys of two members stay two (${key.e ?? JSON.stringify(key.v)})`);
  ok(num.v !== undefined && typeof num.v !== 'object', `${tag}: arithmetic on a member gives a primitive (${num.e ?? num.v})`);
  // C14: an iteration of a member handle, and of what a call answers, ends
  const it = attempt(() => [...mod.LIST].length), set = attempt(() => new Set(mod.LIST()).size), forOf = attempt(() => { let n = 0; for (const _ of mod.LIST.items) n++; return n; });
  ok(it.v === 0 && set.v === 0 && forOf.v === 0, `${tag}: spreading, a Set of a call's answer, a for-of end (${it.e ?? it.v}, ${set.e ?? set.v}, ${forOf.e ?? forOf.v})`);
  ok(mod.LIST.then === undefined && mod.LIST[Symbol.asyncIterator] === undefined, `${tag}: a handle is still no promise and no async list`);
  if (D === 'jest') {
    // C14: the unit's `import Cache from 'pkg'; new Cache()` through jest's CommonJS interop
    const X = interopDefault(mod).default, made = attempt(() => new X());
    ok(typeof X === 'function' && made.v !== undefined, `${tag}: new of the default import through the interop (${made.e ?? typeof X})`);
    const ns = interopStar(mod), viaNs = attempt(() => new ns.Cache());
    ok(viaNs.v !== undefined, `${tag}: new of a named member through a namespace import (${viaNs.e ?? 'ok'})`);
  }
}
// the load-coercions stand-in: the primitive lean answered still comes first; another member of it coerces too
{
  const text = handleStub('pkg', names, new Set(), 'vi', false, false, [], false, false, [{ path: 'module:pkg.ATTR', via: 'toPrimitive', returns: 'v7' }]);
  const mod = await moduleOf(text, 'vi');
  const a = attempt(() => `${mod.ATTR}`), b = attempt(() => `${mod.LIST}`), c = attempt(() => [...mod.LIST]);
  ok(a.v === 'v7', `load-coercions: lean's primitive for its coerced path (${a.e ?? a.v})`);
  ok(typeof b.v === 'string' && b.v !== 'v7', `load-coercions: another member coerces to a string of its own (${b.e ?? b.v})`);
  ok(Array.isArray(c.v), `load-coercions: another member iterates (${c.e ?? 'ok'})`);
}
// the mock of a name no case calls (exec/new-test.mjs stubsOf, uncalled-name-handle: its implementation is lean's handle):
// a constant list the load spreads is one of these too ("function is not iterable" where lean's handle iterated)
{
  const { stubsOf } = await import('../exec/new-test.mjs');
  for (const dialect of ['vitest', 'jest']) {
    const D = dialect === 'jest' ? 'jest' : 'vi';
    const out = stubsOf([{ worldAnswers: [{ kind: 'module', spec: 'some-pkg', member: 'helper', shown: { returns: 1 } }] }], dialect, new Map([['some-pkg', new Set(['helper', 'NAMES'])]]), { links: new Map() });
    const body = /\(\) => \{ ([\s\S]*?const m = \{[\s\S]*?\};)/.exec(out.hoisted.join('\n'))?.[1];
    const m = attempt(() => new Function(D, `${body} return m;`)({ fn: (impl) => impl ?? (() => undefined) }));
    const it = attempt(() => [...m.v.NAMES].length), s = attempt(() => new Set(m.v.NAMES).size), str = attempt(() => `${m.v.NAMES}`);
    ok(it.v === 0 && s.v === 0 && typeof str.v === 'string', `${dialect}: a name no case calls spreads, makes a Set and coerces (${m.e ?? it.e ?? it.v}, ${s.e ?? s.v}, ${str.e ?? typeof str.v})`);
    ok(typeof m.v?.NAMES === 'function' && m.v.helper() === undefined, `${dialect}: it is still callable; a called name stays the bare mock`);
    const mem = attempt(() => typeof m.v.NAMES.optional().describe);
    ok(mem.v === 'function', `${dialect}: a member of it reads as lean's handle does (a schema's .optional()) (${mem.e ?? mem.v})`);
  }
}
// the typed form parses (a stand-in text that does not parse runs no case either)
for (const D of ['vi', 'jest']) for (const virtual of D === 'jest' ? [false, true] : [false]) {
  const text = handleStub('pkg', names, new Set(), D, true, false, [], virtual);
  const out = ts.transpileModule(text, { reportDiagnostics: true, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
  ok((out.diagnostics ?? []).length === 0, `${D}${virtual ? ' virtual' : ''}: the typed text parses (${(out.diagnostics ?? []).map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' ')).join('; ')})`);
}
if (failed) { console.log(`handle-protocols: ${failed} check(s) failed, ${checks} pass`); process.exit(1); }
console.log(`handle-protocols: ${checks} checks pass`);
