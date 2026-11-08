// Lane hs-world-globals (design/hs-world-globals.md): a host global's member typed a primitive, read at load or at run.
// 1. the platform set: Node's navigator (an object the engine holds, no model of lean's sandbox) is in it, typed by
//    lib.dom.d.ts; the sandbox's own models (console, crypto, performance) stay out.
// 2. platformMember: a member of a platform object whose declared type is a primitive is a member answer
//    (navigator.userAgent, navigator.onLine, document.title); an object (navigator.clipboard), a method
//    (document.createElement), an undeclared member and a member of a member are not.
// 3. loadsOf: a walk the writer's own bound stopped, every entry it read answered, of a load that faked no package and
//    whose requests are restated, gives the load's stubs; with a package faked, or with no restated answer, it refuses.
// --break: LEAN_BREAK=hs-world-globals-engine-objects,hs-world-globals-member,hs-world-globals-package-free: parts 1-3 fail.
const MINE = ['hs-world-globals-engine-objects', 'hs-world-globals-member', 'hs-world-globals-package-free'];
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...MINE].filter(Boolean).join(',');
const { platformNames, platformMember } = await import('../exec/fakes/web/platform.mjs');
const { loadsOf } = await import('../exec/new-test.mjs');

let checks = 0, failed = 0;
const ok = (c, m) => { checks++; if (!c) { failed++; console.error(`hs-world-globals: FAIL ${m}`); } };

// 1. the platform set
{
  const n = platformNames();
  ok(n.get('navigator')?.kind === 'object' && n.get('navigator')?.type === 'Navigator', `navigator is a platform object typed Navigator (${JSON.stringify(n.get('navigator') ?? null)})`);
  for (const own of ['console', 'crypto', 'performance']) ok(!n.has(own), `${own} stays the sandbox's own model`);
  ok(n.get('document')?.kind === 'object', 'document stays a platform object');
  ok(!n.has('URL') && !n.has('Event'), 'an engine class (URL, Event) stays the sandbox\'s');
}
// 2. a member typed a primitive
{
  const m = (path) => platformMember({ op: 'get', path });
  for (const p of ['global:navigator.userAgent', 'global:navigator.onLine', 'global:navigator.language', 'global:document.title', 'global:screen.width']) ok(m(p)?.kind === 'member', `${p} is a member answer (${JSON.stringify(m(p))})`);
  for (const p of ['global:navigator.clipboard', 'global:document.createElement', 'global:navigator.noSuchMember', 'global:document.body.id', 'global:Math.PI', 'global:__TAURI__.x']) ok(m(p) === null, `${p} is none (${JSON.stringify(m(p))})`);
  ok(platformMember({ op: 'call', path: 'global:navigator.userAgent' }) === null, 'a call is none');
}
// 3. loadsOf on a walk the writer's own bound stopped
{
  const entry = 'a module binding the call reads was set at load, and loading asked the world (bundle.js:90; loading: get global:navigator.userAgent)';
  const caseOf = ({ fakes = [], answers = [{ kind: 'member', global: 'navigator', member: 'userAgent', value: 'y' }] } = {}) => {
    const graph = [entry];
    Object.defineProperty(graph, 'load', { value: { notes: new Map([[entry, []]]), loadSpecs: [], links: new Map(), held: new Map(), complete: false, resume: () => false, fakes }, enumerable: false });
    return { world: { graph, trace: [], answers: [], pending: [] }, load: { answers, closed: [] }, args: [], outcome: { returned: 1 } };
  };
  const free = loadsOf(caseOf(), 'vitest');
  ok(free instanceof Set && free.size === 0, `package-free, restated: the load's stubs (${free === null ? 'null' : JSON.stringify([...free])})`);
  ok(loadsOf(caseOf({ fakes: ['@acme/store'] }), 'vitest') === null, 'a package faked: the bound refuses');
  ok(loadsOf(caseOf({ answers: [] }), 'vitest') === null, 'no restated answer: the bound refuses');
}
console.log(`hs-world-globals: ${checks} checks, ${failed} failed${BREAK ? ' (--break)' : ''}`);
process.exit(BREAK ? (failed ? 0 : 1) : (failed ? 1 : 0));
