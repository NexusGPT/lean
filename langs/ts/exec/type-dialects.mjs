// (lane m-reach, design/type-dialect-table.md) The JavaScript type dialects whose toolchain changes what a class field is,
// one row per dialect, read by common.mjs fileClassFieldsDefine; langs/ts/toolcount.mjs counts each row.
//   headMarker            a mark in the file's leading comment that says the file is written in the dialect
//   typedField            a class member the dialect alone writes (a field declared by a type annotation, no initializer)
//   stripsTypeOnlyFields  its toolchain strips a type-only field, so the program its build runs has no such key
//   strip                 the reading that blanks the dialect's own syntax before any reading of the file (its grammar:
//                         annotations, `declare` statements, casts to its types; exec/flow-syntax.mjs for Flow)
// The values are the ones the code held before (lane m-tail-proof, design/js-class-fields.md), moved here unchanged.
import { flowStripped } from './flow-syntax.mjs';
export const TYPE_DIALECTS = [
  {
    dialect: 'flow',
    headMarker: /@(?:no)?flow\b/,
    typedField: /^\s+(?:static\s+)?[A-Za-z_$#][\w$]*\??\s*:\s*[^=;(){}\n]+;\s*$/m,
    stripsTypeOnlyFields: true,
    strip: flowStripped,
  },
];
// whether a file's leading comment `head` or its `text` says it is written in a dialect whose toolchain strips type-only fields
export const stripsTypeOnlyFields = (head, text) => TYPE_DIALECTS.some((d) => d.stripsTypeOnlyFields && (d.headMarker.test(head) || d.typedField.test(text)));
// a file's text with every dialect's own syntax blanked, as every reading of lean reads it (common.mjs sourceText)
export const typeDialectReading = (text, file) => TYPE_DIALECTS.reduce((t, d) => (d.strip ? d.strip(t, file) : t), text);
