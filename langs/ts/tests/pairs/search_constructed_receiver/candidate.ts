// An encoder whose code table is module state its constructor fills once (`if (ready === false) this.init()`), and whose
// sink is handed to the constructor (`sink: Record<string, any>`). A method that looks a code up and writes it out reads the table and calls
// the sink's members; neither is there on a receiver no constructor made, and the sink's members are functions
// in the world the program was written for
let ready = false;
let names: Record<number, string>;

export interface Options { prefix: string; flush(): void }

export class Encoder {
  sink: Record<string, any>;
  constructor(sink: Record<string, any>) {
    this.sink = sink;
    if (ready === false) { this.init(); ready = true; }
  }
  init(): void { names = { 0: 'zero', 1: 'one', 2: 'two' }; }
  emit(code: number, opts: Options): string {
    const name = names[code] ?? 'other';
    this.sink.open(name);
    this.sink.mark(opts.prefix);
    this.sink.write(name.length);
    this.sink.pad(0);
    this.sink.align(4);
    this.sink.seal();
    this.sink.sync();
    this.sink.close();
    this.sink.release();
    this.sink.end();
    return opts.prefix + name + "!";
  }
}
