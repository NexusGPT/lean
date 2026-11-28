"use strict";
const parts = require("../parts");
exports.Format = { Snippet: 2 };
exports.connect = (n) => parts.kit.window.show({ n });
