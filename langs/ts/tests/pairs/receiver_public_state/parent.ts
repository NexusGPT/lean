// A stack whose list is a field any caller can write (no modifier: `s.items = [...]`, `s.items.push(x)`), built empty by
// its constructor, and a ledger whose list only its own methods write (`private`). The constructed receiver keeps both
// as the constructor built them; a caller's filled list is a state of the public one only
export class Stack {
  items: number[] = [];
  label = 'stack';
  top(): number | undefined {
    return this.items[this.items.length - 1];
  }
  topSame(): number | undefined {
    return this.items[this.items.length - 1];
  }
}

export class Ledger {
  private entries: number[] = [];
  add(n: number): number {
    this.entries.push(n);
    return this.entries.length;
  }
  last(): number | undefined {
    return this.entries[this.entries.length - 1];
  }
}
