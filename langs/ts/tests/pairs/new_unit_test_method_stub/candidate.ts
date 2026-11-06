// (lane w9eq) a service whose method asks the world through a method of its own receiver: `connect` fetches and hands the
// hub a function no stub would run, so the test spies `connect` with what lean observed it resolve or reject
export interface Hub {
  watch(id: string, onEvent: (event: string) => void): void;
}
export interface Session { id: string; token: string; open: boolean }

export class SessionClient {
  private readonly inbox: string[] = [];

  constructor(private readonly hub: Hub) {}

  // the receiver's own method: its run asks the world (fetch) and hands the hub a function no stub would run
  private async connect(id: string): Promise<Session> {
    const res = await fetch(`https://hub.example.test/sessions/${encodeURIComponent(id)}`);
    const body = (await res.json()) as { token: string; open: boolean };
    this.hub.watch(id, (event) => {
      this.inbox.push(event);
    });
    return { id, token: String(body.token), open: body.open === true };
  }

  async send(id: string, text: string): Promise<string> {
    if (text.length === 0) {
      throw new Error('nothing to send');
    }
    const session = await this.connect(id);
    if (!session.open) {
      return `closed:${session.id}`;
    }
    return `${session.token}:${text.length}`;
  }
}
