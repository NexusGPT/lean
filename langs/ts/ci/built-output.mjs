// (lane m-built-output, design/built-output.md) Built output read off a file's text: a JavaScript or TypeScript file a
// build wrote (a bundle, a minified asset) is an artefact, not source. Decided by the text alone, never by a folder or a
// file name, through the one table below: each row a signal of the text, its words, and the test. A file any row takes
// gets no unit rows; its edits are one artifact row naming it (ci/ledger.mjs, reason `built-output`).
//
// The table's rows, each measured on reading set R and on the 447's changed TS/JS files at their heads (9,309 files;
// lane m-host-module out/built/sigcount.txt) before it was written here:
//   minified  at least 80 % of the text's characters stand in lines of more than 500 characters, and the text is 4 KB or
//             more: set R's committed bundles and minified assets 45 of 46 (the 46th is 36 bytes), one more bundle, no other file;
//             the 447: 0 files (the most a hand-written file reaches is 77.8 %, 5.8 KB of inlined code strings; the
//             longest-line test alone, > 1,000 characters, would take 157 hand-written files there), and the text holds
//             at least two functions (a `function` keyword or an arrow: every bundle of set R holds 5 or more; a long
//             one-line expression, data or a parser's stress input holds none, and stays source, its parse read as before).
// No row names a tool: the signal is the text's layout, which every minifier gives and no hand-written file has.
// LEAN_BREAK=built-output: no file is built output, as before
import { broken } from '../break.mjs';

const LONG_LINE = 500, LONG_SHARE = 0.8, MIN_BYTES = 4096, MIN_FUNCTIONS = 2;
const functionForms = (text) => { let n = 0; const re = /\bfunction\b|=>/g; while (re.exec(text) && ++n < MIN_FUNCTIONS); return n; };
// the share of the text's characters that stand in lines of more than LONG_LINE characters
export function longLineShare(text) {
  if (!text) return 0;
  let long = 0;
  for (const line of text.split(/\r?\n/)) if (line.length > LONG_LINE) long += line.length;
  return long / text.length;
}
export const BUILT_OUTPUT_SIGNALS = [
  { name: 'minified', words: `at least ${LONG_SHARE * 100} % of its characters stand in lines of more than ${LONG_LINE} characters, and it holds functions`,
    test: (text) => Buffer.byteLength(text) >= MIN_BYTES && longLineShare(text) >= LONG_SHARE && functionForms(text) >= MIN_FUNCTIONS },
];
// the row that takes the text, or null
export function builtOutput(text) {
  if (broken('built-output') || typeof text !== 'string' || !text) return null;
  return BUILT_OUTPUT_SIGNALS.find((s) => s.test(text)) ?? null;
}
// an edit that changes nothing but whitespace keeps the reading every file gets (its inert route): the two sides equal
// once whitespace is taken out
export const sameButWhitespace = (a, b) => typeof a === 'string' && typeof b === 'string' && a.replace(/\s+/g, '') === b.replace(/\s+/g, '');
