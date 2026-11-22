// (lane m-hard-survivors-one-argument, design/one-argument.md) the one-argument decision with stand-in counts: no pair of
// lean drops every input today (the instance draw touches the odd inputs only, a meet change the search inputs only), so
// the decision itself is called. Counts only, no time read.   node tests/one-argument-decision.mjs   exit 0 when all hold
import { oneArgumentAsk, oneArgumentWords } from '../exec/one-argument.mjs';
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const C = 'instance draw of a class one side cannot make';
const all = { drawn: 30, compared: 0, dropped: 30, byCause: { [C]: 30 }, drawnApart: 0 };
const some = { drawn: 139, compared: 122, dropped: 17, byCause: { [C]: 17 }, drawnApart: 0 };
const none = { drawn: 30, compared: 30, dropped: 0, byCause: {}, drawnApart: 0 };
// (the lead's word of 22 Nov) the guard: one drop and no difference: ASK; a same-verdict needs zero drops
const a = oneArgumentAsk(all);
check('all dropped: ASK, its words the count and the cause', a?.verdict === 'ASK' && a.reason === `one argument: 30 of 30 inputs could not be handed to both sides (${C}: 30)`, JSON.stringify(a));
check('all dropped, a module unit: ASK, the world named', /answered otherwise by the world/.test(oneArgumentAsk(all, false, 'world')?.reason ?? ''), JSON.stringify(oneArgumentAsk(all, false, 'world')));
check('dropped but a difference found: no ASK (the difference decides)', oneArgumentAsk(all, true) === null && oneArgumentAsk(some, true) === null);
check('some dropped (17 of 139), no difference: ASK, never a same-verdict', oneArgumentAsk(some)?.reason === `one argument: 17 of 139 inputs could not be handed to both sides (${C}: 17)`, JSON.stringify(oneArgumentAsk(some)));
check('none dropped: no ASK and no words (as before)', oneArgumentAsk(none) === null && oneArgumentWords(none) === null);
check('no count (the switch off, or no lane B input): nothing', oneArgumentAsk(null) === null && oneArgumentWords(null) === null && oneArgumentAsk({ drawn: 0, compared: 0, dropped: 0, byCause: {} }) === null);
check('the guard off (LEAN_BREAK=one-argument-guard): as before, ASK only when every input was dropped', oneArgumentAsk(some, false, 'argument', false) === null && /every input was dropped/.test(oneArgumentAsk(all, false, 'argument', false)?.reason ?? ''));
console.log(`one-argument-decision: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
