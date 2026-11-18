// (lane m-merge-lean, design/lib-outside-call.md) lean's lib checker (a TypeScript program over the platform's declaration
// files) is never built under a unit's guarded call: the vm's watchdog, at the call's bound, stopped it half done and the
// next build met TypeScript's state as that stop left it. A call that needs it first, where its input can run again, ends
// at once (LibOutsideCall) and asks for the build; the build then runs outside any call and says so. Where the input
// cannot run again (no restartable scope) it builds in place, as before.
// `node tests/lib-outside-call.mjs` passes; `--break` (LEAN_BREAK=lib-outside-call) must fail.
import vm from 'node:vm';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'lib-outside-call'].filter(Boolean).join(',');
let checks = 0, failed = 0;
const ok = (c, m) => { if (c) checks++; else { failed++; console.log(`lib-outside-call: FAIL ${m}`); } };
const P = await import('../exec/fakes/web/platform.mjs');
const R = await import('../exec/run.mjs');
let G = null; try { G = (await import('../exec/guard-state.mjs')).guard; } catch { G = null; }
ok(!!G && typeof P.buildPlatformLib === 'function' && typeof P.libBuiltUnderGuard === 'function', 'the guard state and the build outside a call exist');
if (G) {
  const env = { ctx: vm.createContext({}) };
  // a call that needs the lib checker first, where its input can run again: it ends at once and asks for the build
  G.restartable++;
  let threw = null; try { R.guardedCall(env, () => P.platformDeclared('HTMLElement', 'instance'), 60000); } catch (e) { threw = e; } finally { G.restartable--; }
  ok(threw?.name === 'LibOutsideCall' && G.libWanted === true && P.platformCheckerBuilt() === false, `the call ends at once and asks for the build, nothing built under the guard (${threw?.name ?? 'no throw'}; wanted ${G.libWanted}; built ${P.platformCheckerBuilt()})`);
  // the build, outside any call
  const was = G.depth;
  P.buildPlatformLib();
  ok(was === 0 && P.platformCheckerBuilt() === true && P.libBuiltUnderGuard() === false && G.libWanted === false, `the build runs outside any call and says so (underGuard ${P.libBuiltUnderGuard()})`);
  // the call again: the checker is there, the members are read
  const keys = R.guardedCall(env, () => P.platformDeclared('HTMLElement', 'instance'), 60000);
  ok(Array.isArray(keys) && keys.includes('innerHTML'), `the call again reads the declared members (${Array.isArray(keys) ? keys.length : keys} keys)`);
}
if (failed) { console.log(`lib-outside-call: ${failed} check(s) failed, ${checks} pass`); process.exit(1); }
console.log(`lib-outside-call: ${checks} checks pass`);
