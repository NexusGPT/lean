// The lead: one reader of the name a module exports a binding under (exec/new-unit.mjs exportedName), for a function and a class.
// A class a CommonJS module exports is exported; the ES forms read as before; a class no form exports is not.
// --break: LEAN_BREAK=class-commonjs-export: the CommonJS class reads as not exported.
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'class-commonjs-export'].filter(Boolean).join(',');
const { classExport, exportKind } = await import('../exec/new-unit.mjs');
const { ts } = await import('../common.mjs');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`class-commonjs-export: FAIL ${m}`); process.exit(1); } checks++; };
const sf = (name, text) => ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true);
const cjs = sf('/x/linked.cjs', '"use strict";\nclass LinkedMap { get(k) { return k; } }\nclass Hidden {}\nclass Other {}\nfunction touch(a) { return a; }\nexports.LinkedMap = LinkedMap;\nmodule.exports.Renamed = Other;\nexports.touch = touch;\n');
ok(classExport(cjs, 'LinkedMap') === 'LinkedMap', `exports.X = X exports the class (${classExport(cjs, 'LinkedMap')})`);
ok(classExport(cjs, 'Other') === 'Renamed', 'module.exports.Y = X exports it under Y');
ok(classExport(cjs, 'Hidden') === false, 'a class no statement exports is not exported');
ok(exportKind({ sf: cjs }, 'touch') === 'touch', 'a function of the same module reads as before');
const obj = sf('/x/obj.cjs', 'class A {}\nclass B {}\nmodule.exports = { A, b: B };\n');
ok(classExport(obj, 'A') === 'A' && classExport(obj, 'B') === 'b', 'module.exports = { A, b: B }');
const whole = sf('/x/whole.cjs', 'class A {}\nmodule.exports = A;\n');
ok(classExport(whole, 'A') === 'default', 'module.exports = X is the default');
const es = sf('/x/es.mts', 'export class A {}\nexport default class B {}\nclass C {}\nclass D {}\nexport { C as See };\nexport function f() {}\n');
ok(classExport(es, 'A') === 'A' && classExport(es, 'B') === 'default' && classExport(es, 'C') === 'See' && classExport(es, 'D') === false, 'the ES forms read as before');
ok(exportKind({ sf: es }, 'f') === 'f', 'an exported function reads as before');
console.log(`class-commonjs-export: ${checks} checks pass`);
