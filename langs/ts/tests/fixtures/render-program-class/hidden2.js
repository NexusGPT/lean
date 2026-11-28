'use strict';
// a class of the program whose state is a private field: lean cannot read it, the mark stays
class HiddenWriter {
  #written = 0;
  write() { this.#written += 1; }
}
Object.defineProperty(HiddenWriter.prototype, Symbol.toStringTag, { value: 'HiddenWriter', writable: false, enumerable: false, configurable: true });

/**
 * @param {number[]} chunks
 */
function pipeAll(chunks) {
  const writer = new HiddenWriter();
  for (let i = 0; i < chunks.length; i++) writer.write(chunks[i]);
  return writer;
}
module.exports = { pipeAll };
