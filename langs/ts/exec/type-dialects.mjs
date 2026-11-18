// (lane m-reach, design/type-dialect-table.md) The JavaScript type dialects whose toolchain changes what a class field is,
// one row per dialect, read by common.mjs fileClassFieldsDefine; langs/ts/toolcount.mjs counts each row.
//   headMarker            a mark in the file's leading comment that says the file is written in the dialect
//   typedField            a class member the dialect alone writes (a field declared by a type annotation, no initializer)
//   stripsTypeOnlyFields  its toolchain strips a type-only field, so the program its build runs has no such key
// The values are the ones the code held before (lane m-tail-proof, design/js-class-fields.md), moved here unchanged.
export const TYPE_DIALECTS = [
  {
    dialect: 'flow',
    headMarker: /@(?:no)?flow\b/,
    typedField: /^\s+(?:static\s+)?[A-Za-z_$#][\w$]*\??\s*:\s*[^=;(){}\n]+;\s*$/m,
    stripsTypeOnlyFields: true,
  },
];
// whether a file's leading comment `head` or its `text` says it is written in a dialect whose toolchain strips type-only fields
export const stripsTypeOnlyFields = (head, text) => TYPE_DIALECTS.some((d) => d.stripsTypeOnlyFields && (d.headMarker.test(head) || d.typedField.test(text)));
