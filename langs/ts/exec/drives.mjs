// A changed line inside a function the unit hands out (design/w9bf-reach-limits.md, lane w9bf). Such a line runs only
// when lean drives that function (run.mjs driveWindow), and lean drives it only after the unit returned: a callback in the
// returned value (`{ onAction: ({ event }) => ... }`), one handed to a world call (`app.use((req, res, next) => ...)`), a
// `.then` handler. A world call faults on a seeded draw (fake.mjs faultDraw, one call in twelve), so a unit that makes
// many world calls before it returns (a translator called once per item) throws on almost every input and its callbacks
// are never driven. When a changed line of either version sits in a function nested in the unit, every other input (the
// odd ones) runs with no seeded fault: the unit returns there and what it handed out is driven; the even inputs keep the
// faults, so the unit's own error paths still run. A world recipe's explicit fault (search.mjs searchWorld) still applies.
// Syntax only, both versions. LEAN_BREAK=reach-drive-callbacks: every input keeps its seeded faults
import { ts, topLevelFunctions } from '../common.mjs';
import { broken } from '../break.mjs';

export const DRIVE_BREAK = 'reach-drive-callbacks';
// a callback the built-ins call during the unit's own call (an array's or a string's method): it runs without the unit
// returning, so it is no handed-out function. The same predicate tells search.mjs valueSites whether a value runs the
// change inside such a function itself (`own`, lane w9bd; one shape for both, design/w9bu-merge.md)
const CALLED_NOW = new Set(['map', 'filter', 'forEach', 'reduce', 'reduceRight', 'some', 'every', 'find', 'findIndex', 'findLast', 'findLastIndex', 'flatMap', 'sort', 'toSorted', 'replace', 'replaceAll', 'from']);
export const calledNow = (fn) => {
  let q = fn; while (q.parent && ts.isParenthesizedExpression(q.parent)) q = q.parent;
  const c = q.parent;
  if (!c || !ts.isCallExpression(c)) return false;
  if (c.expression === q) return true; // an immediately invoked function
  return c.arguments.includes(q) && ts.isPropertyAccessExpression(c.expression) && CALLED_NOW.has(c.expression.name.text);
};
// whether a changed line (1-based numbers in `lines`) of the file lies in a function nested in the unit's own body, one
// the built-ins do not call during the unit's own call (an array method's callback, an immediately invoked function)
export function changeInHanded(sf, unit, lines) {
  if (!sf || !lines || !lines.size) return false;
  const u = topLevelFunctions(sf).get(unit); const node = u && (u.fn ?? u.node);
  if (!node || !node.body) return false;
  const lineOf = (p) => sf.getLineAndCharacterOfPosition(p).line + 1;
  let found = false;
  const walk = (n) => {
    if (found) return;
    if (ts.isFunctionLike(n) && n.body && n !== node && !calledNow(n)) { const a = lineOf(n.getStart(sf)), b = lineOf(n.end); for (const L of lines) if (L >= a && L <= b) { found = true; return; } }
    ts.forEachChild(n, walk);
  };
  walk(node.body);
  return found;
}
// the inputs that run with no seeded fault: the odd ones, for a unit whose change sits in a function it hands out
// (the lead, design/quiet-odd-inputs.md) and for every other unit too: a call into the world faults one time in twelve
// (fake.mjs faultDraw), so a unit that makes N calls runs to its end on (11/12)^N of its inputs: one in two at 8 calls,
// one in eight at 24, one in 440 at 70. A statement late in a long unit was reached by no input, and the world search
// takes one fault back a try. The even inputs keep the seeded faults (the error paths), the odd ones run the unit
// through; a fault the search sets (a world recipe) applies on both. LEAN_BREAK=quiet-odd-inputs: a handed change only
export const quietInput = (handed, i) => i % 2 === 1 && ((handed && !broken(DRIVE_BREAK)) || !broken('quiet-odd-inputs'));
