// p-reach-guards, q-unreached (design/own-deref-unblock.md): a method that reads a receiver field the constructor leaves
// null and init() fills throws on every input (`const { gl, state } = this; state.bindFramebuffer(...)`, `const ctx =
// this.ctx; ctx.save()`, `this.nodes.get(x)`). The plan reads, per member the unit reads on a field of the receiver,
// that field, through a local bound from the receiver too (search.mjs ownDerefReads); a run stopped at `Cannot read
// properties of null (reading 'k')` hands each such field the run found null a handle (run.mjs ownDerefFields,
// ownDerefChanges). The end-to-end move is measured by hand on the bench pairs (design note): a toy receiver's typed
// fields are drawn as handles, so the draws already pass the read there.
// --break: LEAN_BREAK=own-deref-unblock: no field is read, no change made.
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'own-deref-unblock'].filter(Boolean).join(',');
const { ts } = await import('../common.mjs');
const { ownDerefReads } = await import('../exec/search.mjs');
const { ownDerefFields, ownDerefChanges } = await import('../exec/run.mjs');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`own-deref-unblock: FAIL ${m}`); process.exit(1); } checks++; };
const text = `export class Backend {
  constructor() { this.gl = null; this.state = null; this.ctx = null; this.nodes = null; this.count = 0; }
  init(gl) { this.gl = gl; this.state = { bindFramebuffer() {} }; }
  draw(target) {
    const { gl, state: st } = this;
    const ctx = this.ctx;
    st.bindFramebuffer(gl.FRAMEBUFFER, target);
    ctx.save();
    if (this.nodes.get(target)) return 1;
    this.count++;
    return this.count;
  }
}
`;
const sf = ts.createSourceFile('backend.js', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
const reads = ownDerefReads([[sf, 'Backend.draw']]);
ok(JSON.stringify(reads.bindFramebuffer) === '["state"]', `a member read on a local destructured from the receiver under another name names its field (${JSON.stringify(reads)})`);
ok(JSON.stringify(reads.FRAMEBUFFER) === '["gl"]' && JSON.stringify(reads.save) === '["ctx"]' && JSON.stringify(reads.get) === '["nodes"]', 'a destructured local, a local alias and a direct read each name their field');
const own = { gl: {}, state: null, ctx: undefined, nodes: null, count: 0 };
const fields = ownDerefFields(own, 'bindFramebuffer', reads);
ok(fields.length === 1 && fields[0].f === 'state' && fields[0].own === true, `the receiver's own null field the stopped read named is picked (${JSON.stringify(fields)})`);
ok(ownDerefFields(own, 'FRAMEBUFFER', reads).length === 0, 'a field the receiver holds a value in is not picked');
const world = ownDerefFields({}, 'save', reads, new Map([['this.ctx', null]]));
ok(world.length === 1 && world[0].own === false, 'a field the world answered null is picked as a world answer');
const ch = ownDerefChanges(fields);
ok(ch.length === 1 && ch[0].at.join('.') === 'world.this.state' && ch[0].op === 'world', `the change edits the field at this (${JSON.stringify(ch)})`);
console.log(`own-deref-unblock: ${checks} checks pass`);
