import * as host from 'editor-host';

export class Gate {
  constructor(
    private readonly sink: { send(kind: string, at: number): Promise<void> },
    private readonly marks: ReadonlySet<string>,
  ) {}
  async pass(change: host.Change): Promise<string> {
    const last = change.text.charAt(change.text.length - 1);
    if (!this.marks.has(last)) {
      return 'no';
    }
    await this.sink.send(last, change.size);
    return 'sent';
  }
}
