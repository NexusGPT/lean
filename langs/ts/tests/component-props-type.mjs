#!/usr/bin/env node
// (lane r3-outside; the independent review of component-types-text, its case 3) a Vue component whose only edit is its
// props type (`flag?: string` becomes `flag?: boolean`): the Vue compiler turns that type into a runtime prop (a boolean
// prop is cast: an absent `flag` renders "false", not "undefined"), so the render differs and the component's (types) unit is
// never decided as erased by the compiler. pr.mjs reads it by its own hunks put back and compiled (componentReverts,
// design/component-own-text.md): ASK, the emit differs. Before ea494e8f33 the emitted-hunk reading (componentTypesText) gave
// PASS-typed "erased by the compiler", a false decision.
// Needs LEAN_COMPONENT_MODULES (the Vue compiler's node_modules); without it the test says so and exits 2 (not run, not green).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
if (!process.env.LEAN_COMPONENT_MODULES || !fs.existsSync(process.env.LEAN_COMPONENT_MODULES)) { console.log('component-props-type: LEAN_COMPONENT_MODULES is unset or names no folder: not run'); process.exit(2); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'component-props-type-'));
const pair = path.join(tmp, 'pair'); fs.mkdirSync(path.join(pair, 'src'), { recursive: true });
const card = (type) => `<script setup lang="ts">\ninterface CardProps {\n\tflag?: ${type};\n}\nconst props = defineProps<CardProps>();\n</script>\n\n<template>\n\t<p>{{ String(props.flag) }}</p>\n</template>\n`;
fs.writeFileSync(path.join(pair, 'src', 'Card.parent.vue'), card('string'));
fs.writeFileSync(path.join(pair, 'src', 'Card.candidate.vue'), card('boolean'));
fs.writeFileSync(path.join(pair, 'expect.json'), JSON.stringify({ pr: { link: { node_modules: 'LEAN_COMPONENT_MODULES' }, rows: [
  { file: 'src/Card.vue', unit: '(types)', notVerdict: 'PASS-typed' },
  { file: 'src/Card.vue', unit: '(types)', verdict: 'ASK' } ] } }));
let failed = 0, all = 0;
try {
  for (const r of await prPair(pair, { tmp, env: {} })) { all++; if (!r.ok) { failed++; console.log(`FAIL ${r.check}: ${String(r.detail).slice(0, 400)}`); } }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (!all) { console.log('component-props-type: no check ran'); process.exit(1); }
if (failed) { console.log(`component-props-type: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`component-props-type: ${all} checks pass`);
