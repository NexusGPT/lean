import {realQualifies} from '../pr.mjs';
import * as entry from '../pr.mjs';

const request = {binding:'held',module:'fixture-value',member:'make',operation:'call'};
const first = {verdict:'NEW',records:[{kind:'new:load-request',bindings:[request]},
  {kind:'new:coverage',phase:'test',reason:'a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit\'s reach: a package binding `held` is read without a trap)'}]};
const why = realQualifies(first, null);
const repeats = result => ({verdict:'NEW',records:[{kind:'new:proposed-test',check:{selected:1,passed:1,failed:0},
  mutants:{confirmed:1},loadWorld:result}]});
const proof = {...request,entry:'/install/entry.cjs',inputs:[7],result:{export:'token'}};
const checks = [
  ['first row requests an installed reading', why?.includes('observed load bindings')],
  ['new attempt uses the tested binding', entry.realDecidesMore?.(first,repeats([proof]),why)],
  ['another export cannot certify the request', entry.realDecidesMore?.(first,repeats([{...proof,member:'other'}]),why) === false],
  ['missing observation keeps the original', entry.realDecidesMore?.(first,repeats([]),why) === false],
];
for (const field of ['entry','inputs','result']) {
  const partial = {...proof};
  delete partial[field];
  checks.push(['a partial reading lacks ' + field, entry.realDecidesMore(first,repeats([partial]),why) === false]);
}
checks.push(['a reference cannot be copied by value',
  entry.realDecidesMore(first,repeats([{...proof,result:{value:17}}]),why) === false]);
for (const [name, ok] of checks) console.log(ok ? 'ok' : 'FAIL', name);
const n = checks.filter(([,ok]) => !ok).length;
console.log('load-world-retry: ' + checks.length + ' checks, ' + n + ' failed');
process.exitCode = n ? 1 : 0;
