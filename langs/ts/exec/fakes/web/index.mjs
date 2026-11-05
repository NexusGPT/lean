// The web platform's behavioural fakes (design/w2c-web-fakes.md): the globals a unit of browser or edge code reaches,
// each built once per environment, and the rendering of the platform objects whose state lives in internal slots (the
// generic rendering, fake.mjs render, reads own fields only and showed each as `{}`).
import { fetchFake, Request, Response, HostFormData, HostBlob, HostRequest, HostResponse, renderRequest, renderResponse } from './fetch.mjs';
import { HostHeaders, renderHeaders } from './headers.mjs';
import { HostURL, HostURLSearchParams, renderURL, renderSearchParams } from './url.mjs';
import { HostAbortController, HostAbortSignal, HostDOMException, abortSignalClass, renderSignal } from './abort.mjs';
import { HostTextEncoder, HostTextDecoder, renderEncoder, renderDecoder } from './encoding.mjs';
import { hostStructuredClone } from './clone.mjs';
import { storageGlobals, storageOf } from './storage.mjs';
import { platformGlobals } from './platform.mjs';
import { hostObjects } from '../../environment.mjs';

// global name -> the value lane B's sandbox holds under it
export function webGlobals(env) {
  return {
    fetch: fetchFake(env), Request, Response, Headers: HostHeaders, FormData: HostFormData, Blob: HostBlob,
    URL: HostURL, URLSearchParams: HostURLSearchParams, TextEncoder: HostTextEncoder, TextDecoder: HostTextDecoder, structuredClone: hostStructuredClone,
    AbortController: HostAbortController, AbortSignal: abortSignalClass(env), DOMException: HostDOMException,
    ...storageGlobals(env),
  };
}

// a platform object's rendering, or undefined for any other value
export function renderWeb(v, render) {
  const s = storageOf(v); if (s) return { $storage: s.entries() };
  const proto = Object.getPrototypeOf(v);
  if (proto === null || Object.getPrototypeOf(proto) === null) return undefined; // a plain record of either realm (its prototype is an Object.prototype): no platform object, and the common case of every rendering
  if (v instanceof HostURL) return renderURL(v);
  if (v instanceof HostURLSearchParams) return renderSearchParams(v);
  if (v instanceof HostHeaders) return renderHeaders(v);
  if (v instanceof HostRequest) return renderRequest(v);
  if (v instanceof HostResponse) return renderResponse(v);
  if (v instanceof HostAbortController) return { $abortController: renderSignal(v.signal, render) };
  if (v instanceof HostAbortSignal) return { $abortSignal: renderSignal(v, render) };
  if (v instanceof HostDOMException) return { $error: 'DOMException', name: v.name }; // the standard's name is the error's kind (AbortError, TimeoutError); its message is the engine's text
  if (v instanceof HostTextEncoder) return renderEncoder(v);
  if (v instanceof HostTextDecoder) return renderDecoder(v);
  return undefined;
}

// The hook exec/fake.mjs reads (behaviouralFake, behaviouralGlobals) and conformance/fakes.mjs tests (`lookup` +
// `globalsOf`): a specifier (`global:<name>`) -> its fake, built once per environment. Module specifiers: none of the
// web fakes is a module; the Node core modules are exec/fakes/index.mjs (modelAt), the member registry the recording
// proxy asks on every operation. Any specifier under LEAN_FAKES=recording is the recording proxy's (fake.mjs BEHAVIOURAL).
// the platform globals (platform.mjs, lane w9co) first: a web fake of the same name (localStorage) is applied after them.
// (lane w9co2, design/w9co2-platform-by-environment.md) A set exists where the environment the repository's tests run in
// holds it, never everywhere: the web fakes stand for what every host holds (Node's own fetch, URL, AbortController); the
// platform set for the browser's objects, present only under a browser kind the test configuration states (exec/
// environment.mjs hostObjects: jsdom, happy-dom, a custom environment built on one, a file's docblock). An environment
// a sandbox has not read yet (`env.environment === null`, exec/run.mjs sandbox) holds no browser object; one no sandbox
// reads (a fake's own test, conformance/fakes.mjs) is the catalogue: every set
const GLOBAL_SETS = [{ make: platformGlobals, browser: true }, { make: webGlobals }];
const holds = (env, set) => !set.browser || env.environment === undefined || hostObjects(env.environment);
const madeSet = (env, set) => { const made = (env.behaviouralSets ??= new Map()); if (!made.has(set)) made.set(set, set.make(env)); return made.get(set); }; // each set built once per environment: the sandbox's value and a lookup's are one object
export function globalsOf(env) { return Object.assign({}, ...GLOBAL_SETS.filter((set) => holds(env, set)).map((set) => madeSet(env, set))); }
export function lookup(env, specifier) {
  if (!specifier.startsWith('global:')) return null;
  const name = specifier.slice(7);
  for (let i = GLOBAL_SETS.length - 1; i >= 0; i--) { const set = GLOBAL_SETS[i]; if (!holds(env, set)) continue; const g = madeSet(env, set); if (Object.hasOwn(g, name)) return g[name]; }
  return null;
}
// the rendering of a value a behavioural fake made whose state the generic rendering cannot read, or undefined
export const RENDERERS = [renderWeb];
