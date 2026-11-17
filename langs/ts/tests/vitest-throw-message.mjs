#!/usr/bin/env node
// tests/vitest-throw-message.mjs (design/vitest-throw-message.md): lean's runner model reads a toThrow message matcher as
// the runner does. Under vitest (chai's assertThrows): a thrown value with no string message makes toThrow(string) itself
// throw, a falsy thrown value passes any message, a string thrown is its own message, a RegExp tests the message's text.
// Under jest's reading (runnerKind null) the message stays String(value).
//   node tests/vitest-throw-message.mjs           each check green
//   node tests/vitest-throw-message.mjs --break   with vitest-throw-message off: the vitest checks red
import { expectUnder } from '../exec/new-tests.mjs';
const brk = process.argv.includes('--break');
if (brk) process.env.LEAN_BREAK = 'vitest-throw-message';
const outcome = async (kind, thrown, matcher, rejects = false) => {
  const expect = expectUnder(kind);
  try {
    if (rejects) await expect(Promise.reject(thrown)).rejects.toThrow(matcher);
    else expect(() => { throw thrown; }).toThrow(matcher);
    return 'pass';
  } catch (e) { return /itself throws a TypeError/.test(e.message) ? 'matcher throws' : 'fail'; }
};
const checks = [
  ['vitest: a rejected true under toThrow("true") makes the matcher throw', 'vitest', true, 'true', true, 'matcher throws'],
  ['vitest: a thrown object with no message under toThrow("x") makes the matcher throw', 'vitest', { code: 1 }, 'x', false, 'matcher throws'],
  ['vitest: a rejected false passes any message', 'vitest', false, 'anything', true, 'pass'],
  ['vitest: a thrown string is its own message', 'vitest', 'boom here', 'boom', false, 'pass'],
  ['vitest: a RegExp tests a missing message as its text', 'vitest', { code: 1 }, /undefined/, false, 'pass'],
  ['vitest: an Error keeps its message', 'vitest', new Error('bad thing'), 'bad', false, 'pass'],
  ['jest reading: a rejected true under toThrow("true") passes (String(value))', null, true, 'true', true, 'pass'],
];
let bad = 0;
for (const [name, kind, thrown, m, rej, want] of checks) {
  const got = await outcome(kind, thrown, m, rej);
  const ok = got === want;
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${got}${ok ? '' : ` (expected ${want})`}`);
}
console.log(`vitest-throw-message: ${checks.length - bad} of ${checks.length} checks pass${brk ? ' (switch off)' : ''}`);
process.exit(bad ? 1 : 0);
