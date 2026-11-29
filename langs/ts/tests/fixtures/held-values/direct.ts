type Slot = { close(): number };

export class Desk {
  private readonly open = new Map<object, Slot>();

  constructor(private readonly name: string) {}

  finish(ticket: { id: string }): string {
    const slot = this.open.get(ticket);
    if (!slot) return 'none';
    const n = slot.close();
    return n > 3 ? 'late' : 'done';
  }
}
