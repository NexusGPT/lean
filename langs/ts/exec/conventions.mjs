// (lane m-reach, design/conventions-table.md) The file-name and emit conventions lean reads, one table, read by the code that
// decides (the g5 audit's rows 59, 121, 135, 144 and 195 named them inline):
//   TEST_FILE_NAMES  the test-file names the runners' defaults share: a `__tests__` folder (`folder` anywhere in a path,
//                    `folderInRel` as a folder of a repository name), a `.test.`/`.spec.` infix, the `.test.js`-style
//                    suffix, and a stem that names a test (`test`, `tests`, `spec`, `specs` as a word of the stem)
//   ROOT_MARKERS     what marks a checkout's root (its version-control folder), a package (its manifest), an install
//   EMIT_HELPERS     the helpers a compiler's emit calls that lean reads (TypeScript's `__decorate(decorators, target)`)
//   SCHEMA_EXT       the extensions of schema files (GraphQL, protobuf, Avro, XSD, Prisma, Thrift): a file kind
// The values are the ones the code held before, moved here unchanged.
export const TEST_FILE_NAMES = {
  folder: /(?:^|[/\\])__tests__(?:[/\\]|$)/,
  folderInRel: /(?:^|[\/])__tests__[\/]/,
  infix: /\.(?:spec|test)\./,
  suffix: /\.(?:test|spec)\.[cm]?[jt]sx?$/,
  stem: /(?:^|[._-])(?:test|tests|spec|specs)(?:[._-]|$)/i,
};
export const ROOT_MARKERS = { checkout: '.git', manifest: 'package.json', install: 'node_modules' };
export const EMIT_HELPERS = { decorate: '__decorate' };
export const SCHEMA_EXT = /^\.(?:graphqls?|gql|proto|avsc|avdl|xsd|prisma|thrift)$/;
