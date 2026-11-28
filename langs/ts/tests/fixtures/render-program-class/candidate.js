'use strict';
const { SinkWriter } = require('./writer');

/**
 * @param {number[]} chunks
 * @param {boolean} finish
 */
function pipeAll(chunks, finish) {
  const writer = new SinkWriter([]);
  for (const c of chunks) writer.write(c);
  
  return writer;
}
module.exports = { pipeAll };
