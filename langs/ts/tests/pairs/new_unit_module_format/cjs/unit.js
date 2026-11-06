const { scale } = require("./helper");
function grow(n) { return n > 10 ? scale(n) : n + 1; }
module.exports = { grow };
