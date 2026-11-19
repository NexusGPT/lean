// (lane m-built-output, design/built-output-table.md) The content signals of built output, one table, read by
// ci/built-output.mjs: each row a signal of a file's text (never its folder, its name or a tool), its words and its
// measures. A JavaScript or TypeScript file any row takes is built output (an artefact: no unit rows).
//   minified  at least `longShare` of the text's characters stand in lines of more than `longLine` characters, the text is
//             `minBytes` or more, and it holds `minFunctions` function forms (a `function` keyword or an arrow)
// Measured before the values were set (lane m-host-module out/built/sigcount.txt): set R's committed bundles and minified
// assets 45 of 46 (the 46th is 36 bytes), one more bundle, no other file; the 447's 9,309 TS/JS files at their heads 0
// (the most a hand-written file reaches is 77.8 %); a one-line expression or data holds no function and stays source.
export const BUILT_OUTPUT = [
  { name: 'minified', longLine: 500, longShare: 0.8, minBytes: 4096, minFunctions: 2, functionForm: /\bfunction\b|=>/g },
];
