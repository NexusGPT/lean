import { NotFoundError } from 'service-errors';

export class Sessions {
  private readonly owned = new Set<string>(['s1']);

  async cancel(id: string): Promise<string> {
    if (!this.owned.has(id)) throw new NotFoundError('Session not found');
    return `cancelled ${id}`;
  }

  async stream(id: string): Promise<string[]> {
    if (!this.owned.has(id)) throw new NotFoundError('Session not found');
    const events = [`open ${id}`];
    events.push(`close ${id}`);
    return events;
  }
}
