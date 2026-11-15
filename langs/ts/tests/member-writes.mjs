// (design/member-writes.md) a write on a member of a member the case read of a handle it restates
// (`this._boxMesh.material = m`, the receiver's `_boxMesh` read as an object) is the literal's own write.
// --break: LEAN_BREAK=member-writes: "a request no stub answers by itself", refused.
import { worldOf } from '../exec/new-test.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'member-writes'].filter(Boolean).join(',');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`member-writes: FAIL ${m}`); process.exit(1); } checks++; };
const caseOf = (readBack) => ({
  args: [{ $fake: 'arg0' }], outcome: { returned: { $undefined: true } }, receiver: { kind: 'object', class: 'C', fields: ['_boxMesh'] },
  world: {
    trace: [{ op: 'get', path: 'this._boxMesh', args: [] }, { op: 'set', path: 'this._boxMesh.material', args: [{ $fake: 'arg0' }] }, ...(readBack ? [{ op: 'get', path: 'this._boxMesh.material', args: [] }] : [])],
    answers: [{ op: 'get', path: 'this._boxMesh', shown: { returns: { $fake: 'this._boxMesh' } } }, ...(readBack ? [{ op: 'get', path: 'this._boxMesh.material', shown: { returns: { $fake: 'this._boxMesh.material' } } }] : [])],
    graph: [], pending: [],
  },
});
const w = worldOf(caseOf(false), { handles: ['arg0', 'this'], dialect: 'vitest' });
ok(w && !w.refused, `the write lands on the literal's member (refused: ${w?.refused ?? 'none'})`);
const back = worldOf(caseOf(true), { handles: ['arg0', 'this'], dialect: 'vitest' });
ok(back?.refused && /reads back/.test(back.refused), `a write read back stays refused (${back?.refused ?? 'none'})`);
console.log(`member-writes: ${checks} checks pass`);
