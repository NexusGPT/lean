// (lane m-reach, design/runtime-message-table.md) The engine's and the parser's own stop words, in one counted table, read
// by the code that names a stop (langs/ts/toolcount.mjs counts the rows).
//   heapExhausted  V8's words when a process passes its heap limit (the same on Node 20.19, 22.22 and 24.22): a child, a
//                  worker or a ledger worker that died so is `memory`, never a crash (design/memory-stop.md)
//   fatalLine      the line of that report that names the stop
export const RUNTIME_MESSAGES = {
  heapExhausted: /Allocation failed - JavaScript heap out of memory/,
  fatalLine: /FATAL ERROR/,
  // V8's TypeError and SyntaxError texts the search and the loader read a member or a name from (run.mjs derefMember and
  // shapeErrorOf, design/deref-unblock.md and throw-shape-repair; new-unit.mjs and pr.mjs: a named import a module lacks)
  derefRead: /^Cannot read properties of (?:null|undefined) \(reading '([^']+)'\)/,
  createProperty: /^Cannot create property '([^']+)' on /,
  notCallable: /(?:^|[.\s)])([A-Za-z_$][\w$]*)\)? is not a (function|constructor)\b/,
  absentExport: /requested module ['"](.+?)['"] does not provide an export named ['"](.+?)['"]/,
  absentExportWords: /does not provide an export named/,
};
// The TypeScript parser's diagnostics where it had to invent or skip a token (`';' expected`, `Expression expected`, an
// unexpected token or character, an unterminated literal): a file whose every side holds one does not parse
// (ci/ledger.mjs, design/unparsed-data.md). By code, not by the English wording the rule read before: the codes are the
// vendored TypeScript's (5.9.3) whose message holds `expected`, `Unexpected`, `Invalid character` or `Unterminated`
// (scripts of lane m-reach: on 7474 parse diagnostics of 3246 files the codes and the wording agree on every one).
// A new TypeScript release that adds such a message adds its code here.
export const PARSER_STRUCTURAL_CODES = new Set([1002, 1003, 1005, 1007, 1010, 1012, 1068, 1069, 1109, 1110, 1124, 1125, 1126,
  1127, 1128, 1129, 1130, 1131, 1132, 1134, 1135, 1136, 1137, 1138, 1139, 1140, 1141, 1144, 1145, 1146, 1160, 1161, 1177, 1178,
  1179, 1180, 1181, 1199, 1212, 1213, 1214, 1216, 1262, 1271, 1327, 1359, 1360, 1381, 1382, 1434, 1472, 1478, 1496, 1505, 1508,
  2747, 2809, 4125, 5064, 6045, 6059, 6500, 6501, 6502]);
