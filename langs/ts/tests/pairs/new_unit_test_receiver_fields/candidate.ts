// (lane hs-receiver-fields) a member that reads fields of its receiver lean answers with values holding its handles: a
// Map whose values are connections (each a service), and a context whose logger is one; the test builds both fields from
// the reads the case made of them
export interface Logger { log(message: string): void }
export interface Context { logger: Logger; prefix: string }
export interface Reply { ok: boolean; id: string }
export interface Client { command(name: string, body: string): Promise<Reply> }
export interface Connection { client: Client; open: boolean }

export class Relay {
  private readonly connections = new Map<string, Connection>();

  constructor(private readonly ctx: Context) {}

  async send(text: string): Promise<string> {
    if (text.length === 0) {
      return 'empty';
    }
    const sent: string[] = [];
    for (const [key, conn] of this.connections) {
      if (!conn.open) {
        continue;
      }
      const reply = await conn.client.command('send', `${this.ctx.prefix}${text}`);
      if (!reply.ok) {
        this.ctx.logger.log(`failed ${key}`);
        continue;
      }
      sent.push(reply.id);
    }
    return sent.length ? sent.join(',') : 'none';
  }
}
