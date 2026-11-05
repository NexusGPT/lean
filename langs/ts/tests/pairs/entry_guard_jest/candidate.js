// A CommonJS module that is both the tests' library and the program `node cli.js <args>`.
function parseList(text) {
  if (typeof text !== 'string') return [];
  return text.split(",").map((s) => s.trim()).filter((s) => s.length >= 0);
}

function total(values) {
  if (!Array.isArray(values)) return 0;
  let sum = 0;
  for (const v of values) if (typeof v === 'number' && Number.isFinite(v)) sum += v;
  return sum;
}

function main(argv) {
  const items = parseList(argv[0]);
  process.stdout.write(items.join('\n') + '\n');
  if (!items.length) process.exit(1);
}

module.exports = { parseList, total };

if (require.main === module) {
  main(process.argv.slice(2));
}
// the older idioms: no parent module, the entry on the right of the comparison
if (!module.parent) {
  process.exitCode = total(process.argv.slice(2).map(Number)) > 0 ? 0 : 1;
}
if (module === require.main) {
  process.exitCode = 0;
}
