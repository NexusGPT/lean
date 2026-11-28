'use strict';
// a class of the program whose prototype names its kind (Symbol.toStringTag), its state in a symbol-keyed own field
const kState = Symbol('kState');
class SinkWriter {
  constructor(sink) {
    this[kState] = { sink, closed: false, written: 0 };
  }
  write(chunk) {
    this[kState].written += 1;
    this[kState].sink.push(chunk);
  }
  close() {
    this[kState].closed = true;
  }
}
Object.defineProperty(SinkWriter.prototype, Symbol.toStringTag, { value: 'SinkWriter', writable: false, enumerable: false, configurable: true });
module.exports = { SinkWriter, kState };
