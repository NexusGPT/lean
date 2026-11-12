// A unit that builds a tool by a method chain: the built tool keeps its handler typed `(input: unknown, ctx) => …`, the
// handler's own declaration types its input. The edit drops the save, reached only on a record of two non-empty texts.
type Input = { content: string; evidence: string };
type Ctx = { id: string };
type Built = { name: string; handler: (input: unknown, ctx: Ctx) => Promise<unknown> };
class Tool<I> {
  private fn: ((input: I, ctx: Ctx) => Promise<unknown>) | null = null;
  constructor(private readonly name: string) {}
  handler(fn: (input: I, ctx: Ctx) => Promise<unknown>): this { this.fn = fn; return this; }
  build(): Built { return { name: this.name, handler: this.fn as (input: unknown, ctx: Ctx) => Promise<unknown> }; }
}
export function makeNoteTool(sink: { save(text: string, size: number): void }) {
  return new Tool<Input>('note')
    .handler(async (input, ctx) => {
      if (!ctx.id) throw new Error('a note needs an id');
      if (typeof input !== 'object' || input === null) throw new TypeError('a note is a record');
      const fields = Object.entries(input).filter(([, v]) => typeof v === 'string' && v.trim() !== '');
      if (fields.length < 2) throw new Error('a note needs its content and its evidence');
      sink.save(fields.map(([k, v]) => `${k}=${v}`).join(';'), fields.length);
      return { status: 'noted' };
    })
    .build();
}
