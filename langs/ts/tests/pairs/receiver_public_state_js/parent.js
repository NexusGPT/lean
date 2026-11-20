// The untyped case of receiver_public_state (design/hs-public-state.md): plain JavaScript, no field declarations, every
// field open to a caller. Stack's list and map are built by the constructor, their types inferred from its assignments
// (a list, a map): the world answers them on odd draws with values of those types. Store's state is built from a call
// typed any (JSON.parse): no stated type, so it stays the constructor's on every draw, and the candidate's dropped null
// check (no instance the constructor made can need it) reads no difference
function load() { return JSON.parse('{"ok": true}'); }
export class Stack {
  constructor() {
    this.items = [];
    this.cache = new Map();
  }
  top() {
    return this.items[this.items.length - 1];
  }
  look(k) {
    return this.cache.get(k) ?? null;
  }
}
export class Store {
  constructor() {
    this.state = load();
  }
  ready() {
    return this.state !== null && this.state.ok === true;
  }
}
