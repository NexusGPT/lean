// (lane m-hard-survivors-one-argument, design/one-argument.md) the decision that turns lane B's count of the inputs drawn,
// compared and dropped (bound.sameArgument) into the verdict's part, a function of its own so it is tested with stand-in
// counts (tests/one-argument-decision.mjs): no pair of lean can drop every input today.
const causes = (c) => Object.entries(c.byCause ?? {}).map(([k, n]) => `${k}: ${n}`).join('; ');
// every input dropped and no difference: ASK, naming the causes; else null (the verdict comes from the inputs compared).
// `what`: what the two sides could not be handed (an argument; a module unit's input is its world)
export function oneArgumentAsk(c, differs = false, what = 'argument') {
  if (differs || !c || !(c.drawn > 0) || c.compared !== 0) return null;
  return { verdict: 'ASK', reason: `one argument: every input was dropped (${c.dropped} of ${c.drawn}): the two sides could not be handed one ${what} (${causes(c)})` };
}
// some inputs dropped, some compared: the words a same-verdict adds, the number compared; none dropped: null (as before)
export function oneArgumentWords(c) {
  if (!c || !(c.dropped > 0) || !(c.compared > 0)) return null;
  return `one argument: compared on ${c.compared} of ${c.drawn} inputs; ${c.dropped} dropped on both sides (${causes(c)})`;
}
