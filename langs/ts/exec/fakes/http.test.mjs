// The server fakes' protocol against Node's own http and net (design/hs-http-server.md): one stated sequence (create,
// listen, read the bound state, close) run on the fake and on a real server bound to 127.0.0.1, compared by what each
// answers and in which order the callbacks run; a port in use fails as Node's does, and so does closing a server that
// is not listening. `--break`: the recording proxy alone answers, and the protocols fail.
import test from 'node:test';
import assert from 'node:assert/strict';
import realHttp from 'node:http';
import realNet from 'node:net';
import { world, moduleOf, opsSince } from './protocol.mjs';

const tick = () => new Promise((r) => setTimeout(r, 20));
// the sequence: what each step answers, the order the callbacks ran in, against `make(handler)` of either module
async function sequence(make, host) {
  const order = [], out = {};
  const s = make(() => order.push('handler'));
  out.before = { listening: s.listening, address: s.address() };
  s.on('listening', () => order.push('listening'));
  const r = s.listen(0, host, () => order.push('listen-cb'));
  order.push('returned');
  out.returnsServer = r === s;
  out.sync = { listening: s.listening };
  await tick();
  const a = s.address();
  out.after = { listening: s.listening, family: a.family, address: a.address, port: typeof a.port };
  s.on('close', () => order.push('close'));
  s.close(() => order.push('close-cb'));
  order.push('close-returned');
  await tick();
  out.closed = { listening: s.listening, address: s.address() };
  out.order = order.filter((x) => x !== 'handler');
  return out;
}

for (const [name, spec, real] of [['http', 'node:http', realHttp], ['net', 'net', realNet]]) {
  test(`${name}: create, listen, address, close answer and order as Node's`, async () => {
    const env = world(1); const fake = moduleOf(env, spec);
    const want = await sequence((h) => real.createServer(h), '127.0.0.1');
    const got = await sequence((h) => fake.createServer(h), '127.0.0.1');
    assert.deepEqual(got, want);
  });
}
test('the address of a server bound with no host is the unspecified IPv6 one, and a port given is the port bound', async () => {
  const env = world(1); const http = moduleOf(env, 'node:http');
  const real = realHttp.createServer(); await new Promise((r) => real.listen(0, r)); const ra = real.address(); await new Promise((r) => real.close(r));
  const s = http.createServer(); s.listen(4321); const a = s.address();
  assert.deepEqual({ address: a.address, family: a.family }, { address: ra.address, family: ra.family });
  assert.equal(a.port, 4321);
});
test('a listen on a port in use: the error event with Node\'s error, the callback never called, the server not listening', async () => {
  const blocker = realNet.createServer(); await new Promise((r) => blocker.listen(0, '127.0.0.1', r)); const port = blocker.address().port;
  const real = realHttp.createServer(); const realSeen = [];
  const realErr = await new Promise((resolve) => { real.on('error', resolve); real.listen(port, '127.0.0.1', () => realSeen.push('cb')); });
  await new Promise((r) => blocker.close(r));
  // the fake's listen faults on its seeded draw: the first seed whose draw faults it
  let env, s, err, seen;
  for (let seed = 1; seed < 400 && !err; seed++) {
    env = world(seed); env.faultDraw = () => true; const http = moduleOf(env, 'node:http'); seen = [];
    s = http.createServer(); s.on('error', (e) => { err = e; });
    s.listen(port, '127.0.0.1', () => seen.push('cb')); await tick();
  }
  const shape = (e) => ({ message: e.message, code: e.code, errno: e.errno, syscall: e.syscall, address: e.address, port: e.port });
  assert.deepEqual(shape(err), shape(realErr));
  assert.deepEqual(seen, realSeen); assert.equal(s.listening, real.listening);
  assert.ok(env.trace.some((t) => t.op === 'fault' && t.path.endsWith('.listen')), 'the fault is on the trace');
});
test('closing a server that is not listening hands the callback Node\'s ERR_SERVER_NOT_RUNNING', async () => {
  const env = world(1); const http = moduleOf(env, 'node:http');
  const want = await new Promise((r) => realHttp.createServer().close(r));
  const got = await new Promise((r) => http.createServer().close(r));
  assert.deepEqual({ code: got.code, message: got.message }, { code: want.code, message: want.message });
});
// what a listener's writes to the response answer, read on the response it is handed
const writes = (res) => {
  const out = [];
  out.push(['setHeader', res.setHeader('X-A', '1') === res]); out.push(['getHeader', res.getHeader('x-a')]); out.push(['hasHeader', res.hasHeader('X-A'), res.hasHeader('X-B')]);
  out.push(['statusCode', res.statusCode, res.headersSent]);
  out.push(['writeHead', res.writeHead(201, { 'Content-Type': 'application/json' }) === res, res.statusCode, res.getHeader('content-type'), res.headersSent]);
  out.push(['write', res.write('{')]); out.push(['end', res.end('}') === res, res.writableEnded]);
  return out;
};
test('the request listener runs once, at the call, on the world\'s request and a response whose writes answer as Node\'s', async () => {
  let want;
  const real = realHttp.createServer((req, res) => { want = writes(res); });
  await new Promise((r) => real.listen(0, '127.0.0.1', r));
  await new Promise((r) => realHttp.get(`http://127.0.0.1:${real.address().port}/`, (res) => { res.resume(); res.on('end', r); }));
  await new Promise((r) => real.close(r));
  const env = world(1); const http = moduleOf(env, 'node:http'); const m = env.trace.length; let ran = 0, got;
  http.createServer((req, res) => { ran++; got = writes(res); });
  assert.equal(ran, 1);
  assert.deepEqual(got, want);
  assert.deepEqual(opsSince(env, m).filter((x) => x.startsWith('call ')), ['call module:node:http.createServer', ...['setHeader', 'getHeader', 'hasHeader', 'hasHeader', 'writeHead', 'getHeader', 'write', 'end'].map((x) => `call module:node:http.createServer#cb.arg1.${x}`)], 'every write is on the trace');
});
