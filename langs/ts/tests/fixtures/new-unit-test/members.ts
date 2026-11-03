// (lane w9bj) class members, each called on a receiver the test builds
import { readFileSync } from 'node:fs';
import { Store } from './members-base';

// a class built from a config object; its method reads two of the config's fields and writes one of its own
export interface MeterConfig { limit: number; unit: string }
export class Meter {
  private used = 0;
  constructor(private readonly config: MeterConfig) {}
  record(amount: number): string {
    if (amount < 0) throw new Error('a negative amount');
    this.used += amount;
    if (this.used > this.config.limit) return `over by ${this.used - this.config.limit} ${this.config.unit}`;
    return `${this.used} ${this.config.unit}`;
  }
  // a getter: read as a property, never called
  get remaining(): number {
    return Math.max(0, this.config.limit - this.used);
  }
  // a setter: assigned, its outcome what it leaves on the receiver
  set allowance(n: number) {
    if (n < 0) throw new Error('a negative allowance');
    this.used = Math.max(0, this.config.limit - n);
  }
  // a static member: no receiver, called on the class
  static parse(text: string): MeterConfig {
    const [limit, unit] = text.split(' ');
    if (!unit) throw new Error(`no unit in "${text}"`);
    return { limit: Number(limit), unit };
  }
}

// a class whose constructor reads a file: the test stubs the read, then builds the receiver
export class Template {
  private readonly text: string;
  constructor(file: string) { this.text = readFileSync(file, 'utf8'); }
  fill(name: string): string {
    if (this.text.includes('{name}')) return this.text.replace('{name}', name);
    return `${this.text} ${name}`;
  }
}

// a class whose constructor is its base's, in another module: the receiver is an object of the fields the method reads
export class Shelf extends Store {
  count(tag: string): number {
    const n = this.items.get(tag) ?? 0;
    return n > this.limit ? this.limit : n;
  }
}

// a private field only another method sets: no receiver a test builds holds a token, so the branch that reads one is
// reported with the field it reads
export class Session {
  #token: string | null = null;
  open(token: string): void { this.#token = token; }
  describe(prefix: string): string {
    if (this.#token !== null) return `${prefix} open (${this.#token.length})`;
    return `${prefix} closed`;
  }
}

// a helper only a member of a class the module does not export calls: no test imports the class, and the reason says so
function slugOf(s: string): string { return s.trim().toLowerCase(); }
class Index {
  add(s: string): string { return slugOf(s); }
}
export const index = new Index();
