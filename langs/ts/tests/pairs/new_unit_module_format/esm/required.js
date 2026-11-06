// a file of an ES module package ("type": "module") that calls require: Node refuses it (require is not defined), so does lean
const { scale } = require('./helper.mjs');
export function twice(n) { return n > 3 ? scale(n) : n; }
