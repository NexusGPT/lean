// (lane m-hard-ask-budget-stops, design/budget-input.md) every budget stop lean raises (a BudgetError: lean's own bound on
// what one observation may do, never the program's behaviour), by name and by the shape of its message. An observation a
// budget stopped reads `budget: <message>` (run.mjs observe and its kin). The budget-input rule (run.mjs inputSearch) skips
// an input BOTH sides stopped at any of these, when another input completed on both sides; one side alone stays ASK.
// tests/budget-stops.mjs finds every `new BudgetError(` of lean's code and fails on a message no entry here matches.
export const BUDGET_STOPS = [
  { name: 'environment operations', pattern: 'more than \\d+ environment operations', at: 'exec/fake.mjs Env.record (TRACE_GUARD, LOAD_TRACE_GUARD)' },
  { name: 'computed operations', pattern: 'more than \\d+ computed operations', at: 'exec/fake.mjs Env.compute' },
  { name: 'allocation', pattern: 'an allocation of \\S+ by \\S+, past the bound of \\d+', at: 'exec/run.mjs allocationStop' },
  { name: 'stack overflow in a callback', pattern: 'stack overflow inside a callback', at: 'exec/fake.mjs (a callback the world drives)' },
  { name: 'timer instants while awaiting', pattern: 'more than \\d+ timer instants passed while the unit awaited at [\\s\\S]*', at: 'exec/run.mjs awaitUnit (AWAIT_FIRES)' },
  { name: 'timers fired', pattern: 'more than \\d+ timers fired', at: 'exec/run.mjs (the timer loop)' },
  { name: 'fake path length', pattern: 'a fake path longer than \\d+ characters[\\s\\S]*', at: 'exec/fake.mjs (unbounded recursion through the environment)' },
  { name: 'module state', pattern: 'module state', at: 'exec/run.mjs moduleState (MODULE_OBJECTS)' },
  { name: 'class methods', pattern: 'a class with more than \\d+ methods', at: 'exec/run.mjs (DRIVE_METHODS)' },
  { name: 'reachable objects', pattern: 'more than \\d+ reachable objects', at: 'exec/graph.mjs (MAX_OBJECTS)' },
  { name: 'scheduled releases', pattern: 'more than \\d+ scheduled releases in one execution', at: 'exec/program.mjs' },
  { name: 'load CPU bound', pattern: 'the load passed its CPU bound of \\d+ ms[\\s\\S]*', at: 'exec/new-unit.mjs evaluateBounded' },
];
const RE = BUDGET_STOPS.map((s) => [s.name, new RegExp(`^budget: (?:${s.pattern})$`)]);
// the name of the budget stop an observation's harness words hold, or null
export const budgetStopOf = (harness) => { for (const [name, re] of RE) if (re.test(String(harness ?? ''))) return name; return null; };
