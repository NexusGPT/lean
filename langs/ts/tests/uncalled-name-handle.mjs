#!/usr/bin/env node
// (the lead, design/uncalled-name-handle.md) a mocked package's name no case calls answers as lean's handle does: a
// decorator factory called at a class's definition hands a decorator, and the class stays the class.
// `node tests/uncalled-name-handle.mjs` passes; `--break` runs with the switch off and must fail.
import { stubsOf } from '../exec/new-test.mjs';
const BREAK = process.argv.includes('--break'); if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'uncalled-name-handle'].filter(Boolean).join(',');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const kept = () => [{ worldAnswers: [{ kind: 'module', spec: 'some-pkg', member: 'helper', shown: { returns: 1 } }] }];
for (const dialect of ['vitest', 'jest']) {
  const out = stubsOf(kept(), dialect, new Map([['some-pkg', new Set(['helper', 'Injectable'])]]), { links: new Map([['some-pkg', new Set(['Inject'])]]) });
  const text = out.hoisted.join('\n'), D = dialect === 'jest' ? 'jest' : 'vi';
  // the factory's own text, run with a mock function that keeps its implementation, as the runners do before a reset
  const body = /\(\) => \{ ([\s\S]*?const m = \{[\s\S]*?\};)/.exec(text)?.[1];
  let m = null; try { m = new Function(D, `${body} return m;`)({ fn: (impl) => impl ?? (() => undefined) }); } catch (e) { ok(false, `${dialect}: the factory's text runs (${String(e?.message ?? e).slice(0, 120)})`); }
  if (!m) { ok(false, `${dialect}: the factory's members are read (${text.slice(0, 200)})`); continue; }
  const decorate = (decs, target) => { for (const d of decs) { if (typeof d !== 'function') throw new TypeError('decorator is not a function'); target = d(target) || target; } return target; };
  class S {}
  let got = null, threw = null; try { got = decorate([m.Injectable()], S); } catch (e) { threw = String(e?.message ?? e); }
  ok(!threw && got === S, `${dialect}: a decorator factory no case calls hands a decorator and the class stays the class (${threw ?? 'the class was replaced'})`);
  let p = null; try { decorate([m.Inject('TOKEN')], S); p = true; } catch (e) { p = String(e?.message ?? e); }
  ok(p === true, `${dialect}: a second uncalled name, bound by another module of the run, is a decorator too (${p})`);
  ok(m.helper() === undefined, `${dialect}: a name a case calls stays a bare mock function the case answers`);
}
if (failed) { console.log(`uncalled-name-handle: ${failed} check(s) failed`); process.exit(1); }
console.log('uncalled-name-handle: 6 checks pass');
