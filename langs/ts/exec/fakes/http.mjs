// `http`, `https` and `net` (lane hs-http-server, design/hs-http-server.md): a server the unit creates, on the shape the
// three modules share. `createServer([options][, listener])` (and `new Server(...)`) answers a server: a handle of the
// world (`<createServer path>()#k`), every operation on it recorded as on every handle, whose members this model holds
// (modelHandle): `listen(...)` binds and calls its callback after the current job, as Node emits 'listening' on the next
// tick, and answers the server; `listening` and `address()` read the bound state ({ address, family, port }, null before
// listen); `close(cb)` unbinds and calls its callback after the current job (an error, ERR_SERVER_NOT_RUNNING, when it was
// not listening); `on`/`once`/`addListener`/`prependListener` (and `off`/`removeListener`) keep a listener and answer the
// server, and the model fires 'listening', 'close' and 'error' on them as Node does. A member the model does not hold
// (`setTimeout`, `keepAliveTimeout`, ...) is the handle's, answered as every handle's member is.
//
// The connections the world opens: the listener handed to `createServer` (and one handed `on('request' | 'connection' |
// 'secureConnection')`) is run once, at the call, on two handles of the world (the request and the response, or the
// socket), as lean's world runs every function it is handed (fake.mjs runHanded): the request's method, url, headers and
// body are the world's draws, and every write to the response (`setHeader`, `writeHead`, `write`, `end`) is a request on
// the trace. The writer restates the server as it restates every handle a call made (new-test.mjs madeHandle), its
// listener run by the stub of `createServer`, `listen`'s callback run by the stub of `listen` after the job (ranOnce
// `later`).
//
// The world's failure: a `listen` faults on its seeded draw as every request does while the unit listens for 'error', and
// the fault reaches the unit as Node's does, an 'error' event after the current job with the error Node raises for a port in use (`listen EADDRINUSE: address
// already in use <host>:<port>`, code EADDRINUSE, errno -98, syscall 'listen', address, port), the server not listening
// and the callback never called. `createServer` itself never fails (Node's builds an object).
import { drawOf, entries, worldError, recordOf, modelHandle } from './common.mjs';
import { runHanded } from '../fake.mjs';
import { broken } from '../../break.mjs';

// the event of a server whose listener is a connection the world opens (run at the call), by module
const OPENS = { http: ['request'], https: ['request'], net: ['connection'], tls: ['secureConnection'] };
const IPV6 = /:/;
// where `listen(...)` binds, as Node reads its arguments (net.js normalizeArgs): `(port[, host][, backlog][, cb])`,
// `({ port, host, path })`, `(path[, cb])` (a pipe); a port missing, 0 or not a number is one the system picks
function bindOf(env, k, path, args) {
  const a = args.filter((x) => typeof x !== 'function');
  let port = null, host = null, pipe = null;
  if (a[0] && typeof a[0] === 'object' && !a[0].__isFake) { port = a[0].port ?? null; host = a[0].host ?? null; pipe = a[0].path ?? null; }
  else if (typeof a[0] === 'string' && !/^\d+$/.test(a[0])) pipe = a[0];
  else { port = a[0] ?? null; if (typeof a[1] === 'string') host = a[1]; }
  if (pipe !== null) return { pipe: String(pipe) };
  let p = Number(port); if (!Number.isInteger(p) || p <= 0 || p > 65535) p = 32768 + Math.floor(drawOf(env, `${path}()#${k}:port`) * 28232); // Linux's ephemeral range
  const h = host === null || host === undefined ? '::' : host === 'localhost' ? '::1' : String(host); // localhost: Node's lookup in the resolver's own order (verbatim since Node 17), ::1 first
  return Object.defineProperty({ address: h, family: IPV6.test(h) ? 'IPv6' : 'IPv4', port: p }, 'lookup', { value: host !== null && host !== undefined });
}
const after = (f) => { Promise.resolve().then(f).catch(() => {}); };

function serverModel(env, mod, hpath) {
  const st = { bound: null, listeners: new Map() };
  const self = () => env.fake(hpath);
  const listeners = (ev) => (st.listeners.has(ev) ? st.listeners.get(ev) : st.listeners.set(ev, []).get(ev));
  const emit = (ev, ...xs) => { for (const l of listeners(ev).splice(0)) { if (!l.once) listeners(ev).push(l); try { l.fn(...xs); } catch (e) { env.record('callback-throw', `${hpath}.on(${ev})`, [String(e && e.message)]); } } };
  const fnLast = (args) => (typeof args[args.length - 1] === 'function' && !args[args.length - 1].__isFake ? args[args.length - 1] : null);
  const later = (entry, at) => { if (entry && !broken('hs-http-server') && !broken('hs-world-callbacks')) (entry.ran ??= []).push({ at, handles: [], later: true }); };
  const on = (once) => (args, _self, k, path, entry) => {
    const [ev, fn] = args;
    if (typeof fn === 'function' && !fn.__isFake) {
      listeners(String(ev)).push({ fn, once });
      if ((OPENS[mod] ?? []).includes(String(ev))) { if (mod === 'http' || mod === 'https') modelHandle(env, `${path}#cb.arg1`, responseModel(env, `${path}#cb.arg1`)); if (entry && !env.loading && !broken('hs-world-callbacks')) entry.ran ??= []; runHanded(env, path, fn, '', 1, undefined, env.loading ? null : entry); }
    }
    return self();
  };
  const off = (args) => { const [ev, fn] = args; const ls = listeners(String(ev)); const i = ls.findIndex((l) => l.fn === fn); if (i >= 0) ls.splice(i, 1); return self(); };
  const calls = {
    listen: (args, _self, k, path, entry) => {
      env.noteAct?.(path, 'listens on a port'); // (lane r3-no-real-act)
      if (listeners('error').length && !env.loading && env.cbDepth === 0 && env.faultDraw(`${path}()#${k}`)) { env.record('fault', path, []); return portInUse(args, k, path); }
      const cb = fnLast(args);
      const b = bindOf(env, k, path, args);
      if (!b.lookup) st.bound = b; // a host to look up binds after the job, as Node's dns.lookup answers; a port alone (or a pipe) binds in the call
      if (cb) later(entry, args.length - 1);
      after(() => { if (b.lookup) st.bound = b; if (!st.bound) return; emit('listening'); if (cb) cb(); });
      return self();
    },
    close: (args, _self, k, path, entry) => {
      const cb = fnLast(args), was = st.bound;
      st.bound = null;
      if (cb && was) later(entry, args.length - 1);
      after(() => { if (was) emit('close'); if (cb) cb(...(was ? [] : [worldError(Error, 'Server is not running.', { code: 'ERR_SERVER_NOT_RUNNING' })])); });
      return self();
    },
    address: () => (st.bound ? (st.bound.pipe !== undefined ? st.bound.pipe : recordOf(env, st.bound)) : null),
    on: on(false), addListener: on(false), prependListener: on(false), once: on(true), prependOnceListener: on(true),
    off, removeListener: off,
    ref: () => self(), unref: () => self(),
    closeAllConnections: () => undefined, closeIdleConnections: () => undefined,
  };
  // a listen's drawn fault: Node's error for a port in use, emitted after the job; the server stays unbound. Drawn only
  // while the unit listens for 'error': Node throws an 'error' no listener takes out of the process, which no outcome of
  // the unit holds (in lean's run the unit would wait on a callback nothing calls, a harness stop on both sides)
  const portInUse = (args, k, path) => {
    const b = bindOf(env, k, path, args);
    const where = b.pipe !== undefined ? b.pipe : `${b.address}:${b.port}`;
    const e = worldError(Error, `listen EADDRINUSE: address already in use ${where}`, { code: 'EADDRINUSE', errno: -98, syscall: 'listen', ...(b.pipe !== undefined ? {} : { address: b.address, port: b.port }) });
    after(() => emit('error', e));
    return self();
  };
  return entries({ name: `${mod}.Server`, calls, pure: ['listen', 'address', 'on', 'addListener', 'prependListener', 'once', 'prependOnceListener', 'off', 'removeListener', 'ref', 'unref', 'closeAllConnections', 'closeIdleConnections', 'close'], values: { listening: () => !!st.bound } }); // `listen` is pure to the generic fault draw: it draws its own (portInUse)
}

// the response a request listener of http (https) is handed: a handle of the world whose writes answer as Node's
// ServerResponse answers them (`setHeader` and `writeHead` the response, so `res.writeHead(200).end()` chains; `write` true;
// `end` the response), the headers set read back (`getHeader`, `hasHeader`, `getHeaders`), `statusCode` 200 until set or
// written, `headersSent` and `writableEnded` once written and ended. Each write is a request on the trace, as on every handle
function responseModel(env, rpath) {
  const headers = new Map(); let status = 200, sent = false, ended = false;
  const self = () => env.fake(rpath);
  const calls = {
    setHeader: ([name, value]) => { headers.set(String(name).toLowerCase(), value); return self(); },
    getHeader: ([name]) => headers.get(String(name).toLowerCase()),
    hasHeader: ([name]) => headers.has(String(name).toLowerCase()),
    removeHeader: ([name]) => { headers.delete(String(name).toLowerCase()); return undefined; },
    getHeaders: () => recordOf(env, Object.fromEntries(headers)),
    writeHead: ([code, ...rest]) => { status = Number(code); const h = rest.find((x) => x && typeof x === 'object' && !x.__isFake); if (h) for (const [k, v] of Object.entries(h)) headers.set(k.toLowerCase(), v); sent = true; return self(); },
    write: () => { sent = true; return true; },
    end: (args) => { sent = true; ended = true; const cb = args.findLast((x) => typeof x === 'function' && !x.__isFake); if (cb) after(cb); return self(); },
  };
  return entries({ name: 'http.ServerResponse', calls, pure: Object.keys(calls), values: { statusCode: () => status, headersSent: () => sent, writableEnded: () => ended } });
}

function moduleModel(mod) {
  return (env) => {
    const create = (args, _self, k, path, entry) => {
      const hpath = `${path}()#${k}`;
      modelHandle(env, hpath, serverModel(env, mod, hpath));
      const fn = args.findLast((x) => typeof x === 'function' && !x.__isFake);
      if (fn) {
        const at = args.lastIndexOf(fn);
        if (env.knownCallables) env.knownCallables.push({ path, fn });
        if (entry && !env.loading && !broken('hs-world-callbacks')) entry.ran ??= [];
        if (mod === 'http' || mod === 'https') modelHandle(env, `${path}#cb.arg1`, responseModel(env, `${path}#cb.arg1`));
        if (fn.length <= 2) runHanded(env, path, fn, '', at, undefined, env.loading ? null : entry);
      }
      return env.fake(hpath);
    };
    let made = 0; // `new Server(...)`: the same server, its handle named after the construct
    return entries({ name: mod, calls: { createServer: create }, classes: { Server: (args) => create(args, null, ++made, `new module:node:${mod}.Server`, null) }, pure: ['createServer'] });
  };
}
export const httpModel = moduleModel('http');
export const httpsModel = moduleModel('https');
export const netModel = moduleModel('net');
