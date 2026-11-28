// (lane m-hard-ask-host-closed, design/realm-guard.md) the detector of a changed host realm. The unit's context is handed
// some of the host's own classes (exec/run.mjs sandbox: Object, Array, String, Promise, Error's proxies, Buffer, ...) and
// real builtins (exec/fakes/pure.mjs). A program that changes one of their members, or freezes one, changes it for lean's
// own code and for the other side in the same worker: a real difference hidden, a false WITNESS, every switch off, lane B
// broken (out/cg/proto pairs of 22 Nov). Until the program's names are the context's own classes, this module FINDS such
// a change and the unit reads ASK (kind host-realm-changed); members added alike by both sides keep the verdict.
// - The fingerprint: for each host class and object below, its own members and its prototype's own members (key, value
//   identity, attributes) and whether it is extensible, sealed or frozen: taken ONCE when this module loads, in the
//   worker, before any code under check runs (the true state).
// - The guards (exec/run.mjs): after each side's load and after each side's input, and at the unit's end; a change is
//   attributed to the side and the phase whose guard first sees it.
// - The detector uses nothing the program can change: its reflection functions are taken below, when the module loads;
//   below the marker it walks with index loops and calls no method of any value (tests/realm-guard.mjs reads this file).
// LEAN_BREAK=host-realm-guard (read once, here): no fingerprint, no guard, as before.
import { broken } from '../break.mjs';
const MEASURING = process.env.LEAN_MEASURE_SEARCH === '1'; // (the lead, 28 Nov) read once at load: the aid below acts under the operator's measuring setting alone
const OFF = broken('host-realm-guard');
const deleteProperty = Reflect.deleteProperty, defineProperty = Reflect.defineProperty; // (the phase guards of 22 Nov) a side's additions given back before its next step // (the repair of 22 Nov) a member a side added is taken away at the end of its input
const ownKeys = Reflect.ownKeys, gopd = Reflect.getOwnPropertyDescriptor, isExtensible = Reflect.isExtensible, getProto = Reflect.getPrototypeOf, apply = Reflect.apply;
const isFrozen = Object.isFrozen, isSealed = Object.isSealed, same = Object.is, hasOwn = Object.hasOwn, objectCreate = Object.create, nullObject = () => objectCreate(null);
const fnText = Function.prototype.toString, symbolDescription = Object.getOwnPropertyDescriptor(Symbol.prototype, 'description').get;
const toStr = String, NAMES = ['Object', 'Function', 'Array', 'String', 'Number', 'Boolean', 'Symbol', 'BigInt', 'Math', 'JSON', 'Reflect', 'Proxy', 'Promise', 'Map', 'Set', 'WeakMap', 'WeakSet', 'WeakRef', 'FinalizationRegistry', 'Date', 'RegExp', 'Error', 'EvalError', 'RangeError', 'ReferenceError', 'SyntaxError', 'TypeError', 'URIError', 'AggregateError', 'ArrayBuffer', 'SharedArrayBuffer', 'DataView', 'Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array', 'Float32Array', 'Float64Array', 'BigInt64Array', 'BigUint64Array', 'Atomics', 'Intl', 'URL', 'URLSearchParams', 'TextEncoder', 'TextDecoder', 'AbortController', 'AbortSignal', 'Event', 'EventTarget', 'CustomEvent', 'DOMException', 'Headers', 'Request', 'Response', 'Blob', 'FormData', 'Buffer', 'Iterator'];
const TARGETS = [];
if (!OFF) {
  const add = (path, v) => { if (v !== null && (typeof v === 'object' || typeof v === 'function')) TARGETS.push([path, v]); };
  const withProto = (path, v) => { add(path, v); if (typeof v === 'function') { const d = gopd(v, 'prototype'); if (d && 'value' in d) add(path + '.prototype', d.value); } };
  for (const n of NAMES) withProto(n, globalThis[n]);
  const typed = getProto(Uint8Array); withProto('%TypedArray%', typed);
  const it = (x) => getProto(x); add('%ArrayIteratorPrototype%', it([][Symbol.iterator]())); add('%IteratorPrototype%', it(it([][Symbol.iterator]())));
  add('%MapIteratorPrototype%', it(new Map()[Symbol.iterator]())); add('%SetIteratorPrototype%', it(new Set()[Symbol.iterator]())); add('%StringIteratorPrototype%', it(''[Symbol.iterator]()));
  add('%RegExpStringIteratorPrototype%', it(/a/[Symbol.matchAll]('a'))); add('%AsyncFunction.prototype%', getProto(async () => {})); add('%GeneratorFunction.prototype%', getProto(function* () {}));
  for (const [m, members] of [['events', ['EventEmitter']], ['util', []], ['string_decoder', ['StringDecoder']], ['querystring', []], ['assert', []], ['net', []], ['http', []]]) {
    let mod = null; try { mod = process.getBuiltinModule(m); } catch { mod = null; }
    if (!mod) continue; add('module:' + m, mod); for (const k of members) withProto('module:' + m + '.' + k, mod[k]);
  }
  try { const u = process.getBuiltinModule('util'); add('module:util.inspect', u.inspect); add('module:util.inspect.defaultOptions', u.inspect.defaultOptions); } catch { /* none */ }
}
export const targetCount = () => TARGETS.length;
export const counts = { comparisons: 0, membersRead: 0 };
// ---- body: below this line no method of any value is called (tests/realm-guard.mjs) ----
const memberLabel = (k) => (typeof k === 'symbol' ? '[' + toStr(apply(symbolDescription, k, [])) + ']' : k);
const attrs = (d) => (d.writable ? 'w' : '-') + (d.enumerable ? 'e' : '-') + (d.configurable ? 'c' : '-');
function fingerprint(v) {
  const keys = ownKeys(v), members = nullObject();
  for (let i = 0; i < keys.length; i++) { const d = gopd(v, keys[i]); counts.membersRead++; members[keys[i]] = hasOwn(d, 'value') ? { kind: 'value', value: d.value, attrs: attrs(d) } : { kind: 'accessor', get: d.get, set: d.set, attrs: attrs(d) }; }
  return { extensible: isExtensible(v), sealed: isSealed(v), frozen: isFrozen(v), keys, members };
}
const TRUE = [];
for (let i = 0; i < TARGETS.length; i++) TRUE[TRUE.length] = fingerprint(TARGETS[i][1]);
// (lean's own change) exec/run.mjs guards five host builtins against huge allocations (guardHostBuiltins) at the first
// context it builds, before any code under check runs: the true state is taken again then, ONCE per process, so lean's
// own wrappers are part of it
let rebased = false;
export function realmRebase() { if (OFF || rebased) return; rebased = true; for (let i = 0; i < TARGETS.length; i++) TRUE[i] = fingerprint(TARGETS[i][1]); }
const signature = (v) => { if (v === null || (typeof v !== 'object' && typeof v !== 'function')) return typeof v + ':' + toStr(v); if (typeof v === 'function') { try { return 'function:' + apply(fnText, v, []); } catch { return 'function:(no text)'; } } return 'object'; };
const memberDiffers = (a, b) => a.kind !== b.kind || a.attrs !== b.attrs || (a.kind === 'value' ? !same(a.value, b.value) : !same(a.get, b.get) || !same(a.set, b.set));
// the realm's changes against the true state now: [{ path, kind, token, signature }]; token: what makes two sightings the same change
function changesNow() {
  const out = [];
  if (OFF) return out;
  counts.comparisons++;
  for (let t = 0; t < TARGETS.length; t++) {
    const path = TARGETS[t][0], v = TARGETS[t][1], was = TRUE[t];
    const ext = isExtensible(v), sealed = isSealed(v), frozen = isFrozen(v);
    if (frozen !== was.frozen) out[out.length] = { path, kind: 'frozen', token: 'frozen' };
    else if (sealed !== was.sealed) out[out.length] = { path, kind: 'sealed', token: 'sealed' };
    else if (ext !== was.extensible) out[out.length] = { path, kind: 'not extensible', token: 'not extensible' };
    const keys = ownKeys(v), seen = nullObject();
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i], d = gopd(v, k); counts.membersRead++; seen[k] = true;
      if (!d) continue;
      const now = hasOwn(d, 'value') ? { kind: 'value', value: d.value, attrs: attrs(d) } : { kind: 'accessor', get: d.get, set: d.set, attrs: attrs(d) };
      const before = was.members[k];
      if (!before) out[out.length] = { path: path + '.' + memberLabel(k), kind: 'added', token: now.kind === 'value' ? now.value : now.get, signature: signature(now.kind === 'value' ? now.value : now.get), holder: v, key: k };
      else if (memberDiffers(before, now)) out[out.length] = { path: path + '.' + memberLabel(k), kind: before.kind === now.kind && before.attrs !== now.attrs && (now.kind === 'value' ? same(before.value, now.value) : same(before.get, now.get) && same(before.set, now.set)) ? 'attributes' : 'replaced', token: now.kind === 'value' ? now.value : now.get };
    }
    for (let i = 0; i < was.keys.length; i++) if (!seen[was.keys[i]]) out[out.length] = { path: path + '.' + memberLabel(was.keys[i]), kind: 'removed', token: 'removed' };
  }
  return out;
}
// the unit's account: the changes each guard first saw, with the side and the phase
let last = nullObject(), events = [], dirty = false;
export const realmDirty = () => dirty;
// (lane m-hard-survivors-one-argument-fix) read only: whether a guard of this unit already saw a change; another rule's
// answer waits for the detector's (realmResult) when it did
export const realmChangedNow = () => !OFF && events.length > 0;
// at a unit's start: a realm changed before it (an earlier unit of this process) is its first fact
export function realmStart() { events = []; last = nullObject(); const now = changesNow(); for (let i = 0; i < now.length; i++) last[now[i].path] = now[i].token; return now.length; }
// (the repair of 22 Nov, design/realm-guard.md "each side from the true state") `input` names the input the guard closes
// or belongs to (its load, its run); `end` marks the guard at the end of a side's input. There, every member the side
// ADDED to a host holder is taken away again (deleteProperty), so the other side and the next input start from the
// true state, and a side's own additions are its own: two sides that add alike are seen to add alike, input by input.
// A member that cannot be taken away (not configurable) stays, and is a change the run keeps (worst, below).
// (the phase guards of 22 Nov, design/realm-guard.md "a side alive across steps") with `end`, the guard returns what it
// took away ({ holder, key, descriptor } each): a phase where both sides stay alive and their steps interleave (the
// environment programs, the class programs, a mount before its input runs) gives a side its own additions back before
// its next step (realmGive), so a side's polyfill stays in place for its own later steps and the other side never sees it
export function realmGuard(side, at, input = null, end = false) {
  const held = [];
  if (OFF) return held;
  const now = changesNow();
  for (let i = 0; i < now.length; i++) {
    const c = now[i];
    if (!(c.path in last) || !same(last[c.path], c.token)) { events[events.length] = { path: c.path, kind: c.kind, side, at, input, ...(c.signature !== undefined ? { signature: c.signature } : {}) }; last[c.path] = c.token; }
    if (end && c.kind === 'added') {
      const d = gopd(c.holder, c.key);
      if (deleteProperty(c.holder, c.key)) { last[c.path] = undefined; deletePathMark(c.path); held[held.length] = { holder: c.holder, key: c.key, descriptor: d }; }
      else events[events.length] = { path: c.path, kind: 'added, not removable', side, at, input };
    }
  }
  return held;
}
// a side's own additions put back before its next step (the list its last guard took away); one that cannot be put back
// (its holder made non-extensible since) is a change the run keeps
export function realmGive(held) {
  if (OFF || !held) return;
  for (let i = 0; i < held.length; i++) { const h = held[i]; if (!defineProperty(h.holder, h.key, h.descriptor)) events[events.length] = { path: 'given back', kind: 'not given back', side: null, at: 'a side\'s next step' }; }
}
function deletePathMark(p) { deleteProperty(last, p); }
export const KEPT = 12;
// at the unit's end: null when nothing changed; else { key, ask, words }
export function realmEnd() {
  if (OFF) return null;
  realmGuard(null, 'the unit\'s end');
  if (!events.length) return null;
  dirty = true;
  // (the repair of 22 Nov) the additions are compared INPUT BY INPUT: each side ran that input from the true state (the
  // guard at its input's end took the side's additions away), so a member the parent adds and the candidate adds alike
  // on the same input is the same addition, whichever side's guard saw it first
  let worst = null; const byInput = nullObject(), inputs = [];
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (e.kind !== 'added' || (e.side !== 'parent' && e.side !== 'candidate')) { if (!worst) worst = e; continue; }
    const at = toStr(e.input);
    if (!(at in byInput)) { byInput[at] = { parent: nullObject(), candidate: nullObject(), keys: { parent: [], candidate: [] } }; inputs[inputs.length] = at; }
    const b = byInput[at];
    if (!(e.path in b[e.side])) b.keys[e.side][b.keys[e.side].length] = e.path;
    b[e.side][e.path] = e.signature;
  }
  let differs = null;
  if (!worst) {
    const order = ['parent', 'candidate'];
    for (let n = 0; n < inputs.length && !differs; n++) {
      const b = byInput[inputs[n]];
      for (let s = 0; s < 2 && !differs; s++) { const a = order[s], o = order[1 - s]; for (let i = 0; i < b.keys[a].length && !differs; i++) { const p = b.keys[a][i]; if (!(p in b[o])) differs = { path: p, why: `added by the ${a} only (input ${inputs[n]})`, sig: b[a][p], input: inputs[n] }; else if (b[a][p] !== b[o][p]) differs = { path: p, why: `added by both sides with another source or value (input ${inputs[n]})` }; } }
    }
  }
  // (lane h28-ask, aid) the words of a difference name every sighting of its member (side, phase, input), up to 8, and
  // the head of the added value's text; first those at the input the difference was found at, then how many each side
  // had over the unit. LEAN_BREAK=realm-words-sightings: none
  let seenWords = '';
  if (differs && MEASURING && !broken('realm-words-sightings')) { let k = 0, w = ''; for (let i = 0; i < events.length && k < 8; i++) { const e = events[i]; if (e.path !== differs.path || toStr(e.input) !== differs.input) continue; w += (k ? '; ' : '') + toStr(e.side) + ' at ' + toStr(e.at); k++; } let np = 0, nc = 0, no = 0; for (let i = 0; i < events.length; i++) { const e = events[i]; if (e.path !== differs.path) continue; if (e.side === 'parent') np++; else if (e.side === 'candidate') nc++; else no++; } w += '; over the unit: parent ' + toStr(np) + ', candidate ' + toStr(nc) + ', no side ' + toStr(no); let head = ''; const s = toStr(differs.sig); for (let i = 0; i < s.length && i < 80; i++) head += s[i]; seenWords = ` [sightings: ${w}; added value: ${head}]`; }
  const shown = []; for (let i = 0; i < events.length && i < KEPT; i++) { const e = events[i]; shown[shown.length] = { path: e.path, kind: e.kind, side: e.side ?? 'unknown', at: e.at }; }
  const ask = !!(worst || differs);
  const words = worst ? `host realm changed: ${worst.kind} ${worst.path} (by ${worst.side ? 'the ' + worst.side : 'an unattributed phase'}, at ${worst.at}): a builtin of lean's own realm, handed to the program, was changed, and lean cannot compare the two versions in one process once a builtin of its own realm is changed`
    : differs ? `host realm changed: ${differs.path} ${differs.why}: the two versions add different members to a builtin of lean's own realm, and lean cannot compare them in one process once a builtin of its own realm is changed${seenWords}` : null;
  if (!worst) dirty = false; // (the repair) every addition was taken away: the realm is the true state again
  return { key: { changes: shown, total: events.length, verdict: ask ? (worst ? 'ASK: a member replaced, removed or its holder frozen' : 'ASK: the two sides add differently') : 'kept: both sides add the same members' }, ask, worst: !!worst, words };
}
