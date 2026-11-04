// candidate.ts: route and tagAll written another way, equal in JavaScript; routeSwapped, stamp and tagAllOff changed.
// A read after a call that may change what it reads, taken as the call left it (design/w9cm-read-after-call.md). The
// refused cases (an outside callee or a same-file callee that stores what it is handed, an array let out before its
// push) stop their file: tests/w9cm-read-after-call.mjs holds them
import { touch, log, touchAll, keepNums, note } from 'lib';
export type Item = { id: number; err: boolean };
export type Holder = { tags: number[] };

// case 1: pushes on arrays the unit made and no call holds yet, after outside calls handed objects of their element type
export function route(items: Item[]): Item[][] {
  const failed: Item[] = [];
  const passed: Item[] = [];
  for (const item of items) {
    touch(item);
    if (item.err) failed.push(item);
    else passed.push(item);
  }
  return [passed, failed];
}

// the same, the candidate returns the arrays in each other's place
export function routeSwapped(items: Item[]): Item[][] {
  const bad: Item[] = [];
  const good: Item[] = [];
  for (const it of items) {
    touch(it);
    if (it.err) bad.push(it);
    else good.push(it);
  }
  return [bad, good];
}

// case 2: an element written after a call of an any value, which may change the array: written into the array as the
// world holds it, the world told; the candidate writes it first
export function stamp(out: number[][], g: any): void {
  out[0] = [];
  g.touch();
}

// a same-file callee that hands the outside only text (its argument any: it may hold any object)
function count(xs: any[]): number {
  log(`counting ${xs.length}`);
  return xs.length;
}

// case 1: a call of a same-file unit whose body hands the outside nothing of what it is handed, then a write into an
// object of the handed type
export function tagAll(p: Holder, xs: any[]): number {
  const k = count(xs);
  p.tags.push(k);
  const len = p.tags.length;
  return len;
}

// the same, the candidate pushes another number
export function tagAllOff(p: Holder, xs: any[]): number {
  const n = count(xs);
  p.tags.push(n + 1);
  return p.tags.length;
}

// a same-file callee that hands what it is handed to an outside call
function keepVia(xs: any[]): void {
  touchAll(xs);
}

// case 1 kept honest: the callee's body hands xs to the outside, which may change p; the candidate reads p.tags before
// the call (LEAN_BREAK=reached-callee: the callee hands nothing, and the read after the call is taken before it)
export function viaCallee(p: Holder, xs: any[]): number {
  const n = p.tags.length;
  keepVia(xs);
  return n;
}

// case 1 kept honest: an array the unit made, let out to the outside before its length is read; the candidate answers
// the length it had before (LEAN_BREAK=fresh-unheld: the array is taken for one no call holds)
export function lengthAfterHand(): number {
  const xs: number[] = [];
  keepNums(xs);
  return 0;
}

// a literal handed to the outside reaches no object, whatever type the decider reads in the slot of an unresolved
// callee; xs holds any value, so before every handed value was taken to reach it
// (LEAN_BREAK=literal-argument: the literal handed as its type says, and the push after the call refused again)
export function labelled(xs: any[]): number {
  note('saving');
  xs.push(1);
  const n = xs.length;
  return n;
}
