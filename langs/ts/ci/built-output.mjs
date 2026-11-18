// (lane m-built-output, design/built-output.md) Built output read off a file's text: a JavaScript or TypeScript file a
// build wrote (a bundle, a minified asset) is an artefact, not source. Decided by the text alone, never by a folder or a
// file name, through the counted table exec/built-output-table.mjs (BUILT_OUTPUT: each row a signal, its measures). A file
// any row takes gets no unit rows; its edits are one artifact row naming it (ci/ledger.mjs, reason `built-output`).
// LEAN_BREAK=built-output: no file is built output, as before
import { broken } from '../break.mjs';
import { BUILT_OUTPUT } from '../exec/built-output-table.mjs';

// the share of the text's characters that stand in lines of more than `longLine` characters
export function longLineShare(text, longLine = BUILT_OUTPUT[0].longLine) {
  if (!text) return 0;
  let long = 0;
  for (const line of text.split(/\r?\n/)) if (line.length > longLine) long += line.length;
  return long / text.length;
}
// the function forms the text holds, counted up to `most`
const functionForms = (text, re, most) => { let n = 0; const r = new RegExp(re.source, 'g'); while (r.exec(text) && ++n < most); return n; };
const takes = (row, text) => Buffer.byteLength(text) >= row.minBytes && longLineShare(text, row.longLine) >= row.longShare && functionForms(text, row.functionForm, row.minFunctions) >= row.minFunctions;
const wordsOf = (row) => `at least ${row.longShare * 100} % of its characters stand in lines of more than ${row.longLine} characters, and it holds functions`;
// the row that takes the text ({ name, words }), or null
export function builtOutput(text) {
  if (broken('built-output') || typeof text !== 'string' || !text) return null;
  const row = BUILT_OUTPUT.find((r) => takes(r, text));
  return row ? { name: row.name, words: wordsOf(row) } : null;
}
// an edit that changes nothing but whitespace keeps the reading every file gets (its inert route): the two sides equal
// once whitespace is taken out
export const sameButWhitespace = (a, b) => typeof a === 'string' && typeof b === 'string' && a.replace(/\s+/g, '') === b.replace(/\s+/g, '');
