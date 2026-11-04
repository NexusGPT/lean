// lane w9bd (design/w9bd-early-exit.md): two units every input of which leaves before the change, at the world's answer
import { i18n } from 'host-i18n';

// a handler the unit hands out: the event the world hands it is asked to stop, then the step is reported. Each member of
// the event is called: in the world the handler was written for each is a function
export function onKey(step: number) {
  return (ev: any) => {
    ev.preventDefault();
    ev.stopPropagation();
    ev.stopImmediatePropagation();
    ev.target.blur();
    ev.currentTarget.focus();
    ev.view.scrollTo(0, 0);
    return `stopped at ${step}`;
  };
}

const KEYS = ['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9', 'b0', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'b9', 'c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'd0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7', 'e8', 'e9'];

// every label asked of the translation service, one request per key, then the count: a request the world refuses
// (a seeded fault) rejects the call before the count
export async function labels(base: number): Promise<number> {
  const out: unknown[] = [];
  for (const k of KEYS) out.push(await i18n.translate(k));
  return base + out.length;
}
