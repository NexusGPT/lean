// m-reach (list-export-init): a module binding made by a call (`const M = make()`) that the load-init transform
// (exec/run.mjs initMarks, lane hs-other) rewrites into `let M; try { M = make() } catch ...` stays exported when the
// module exports it later by a list: TypeScript's CommonJS emit hangs `exports.M = M` on the original statement, and the
// rewritten one lost it, so every importer read undefined (a model, a router, an upload middleware made by a call and
// exported in a list; out/g3 of m-reach). Each export form read by an importer through lean's own sandbox (run.mjs
// sandbox): a list (`export { M }`), a renamed one (`export { R as Renamed }`), several declarators, a `let`, a list of
// the default (`export { D as default }`), a later `export default E`, a re-export through another module, and the
// forms that worked before (`export const C = make()`, a binding of no call). --break: LEAN_BREAK=list-export-init, the
// old rewrite: the listed bindings read undefined
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'list-export-init'].filter(Boolean).join(',');
const here = path.dirname(fileURLToPath(import.meta.url));
const fx = path.join(here, 'fixtures', 'list-export-init');
const { sandbox } = await import('../exec/run.mjs');
const { Environment } = await import('../exec/fake.mjs');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`list-export-init: FAIL ${m}`); process.exit(1); } checks++; };
const sb = sandbox(new Environment(1), fx);
const got = sb.load(path.join(fx, 'importer.ts')).read();
console.log('list-export-init: read by the importer:', JSON.stringify(got));
const listed = ['M', 'Renamed', 'A', 'B', 'L', 'D', 'M2'];
for (const k of listed) ok(got[k] === 'function', `${k}, a binding made by a call and exported by a list, reads as the package's handle in the importer (got ${got[k]})`);
ok(got.E === 'function', `a later \`export default E\` of a binding made by a call reads as the handle, as before (got ${got.E})`);
ok(got.C === 'function', `\`export const C = make()\` reads as the handle, as before (got ${got.C})`);
ok(got.P === 'number', `a listed binding of no call reads as its value, as before (got ${got.P})`);
console.log(`list-export-init: ${checks} checks passed${BREAK ? ' (break)' : ''}`);
