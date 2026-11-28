'use strict';
const { SinkWriter } = require('./writer');

/**
 * @param {number[]} chunks
 * @param {boolean} finish
 */
function pipeAll(chunks, finish) {
  const writer = new SinkWriter([]);
  for (let i = 0; i < chunks.length; i++) writer.write(chunks[i]);
  if (finish === true || finish) writer.close();
  return writer;
}
module.exports = { pipeAll };
