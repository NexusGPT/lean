// a class member whose last statement runs only when eight members of what an untyped source answers are all truthy,
// each tested in its own guard
export class Probe {
  constructor(private readonly source: any) {}

  async check(id: string): Promise<string> {
    const state = await this.source.read(id);
    if (!state.ready) return 'a';
    if (!state.live) return 'b';
    if (!state.open) return 'c';
    if (!state.warm) return 'd';
    if (!state.fresh) return 'e';
    if (!state.full) return 'f';
    if (!state.kept) return 'g';
    if (!state.sent) return 'h';
    throw new Error('all eight are set');
  }
}
