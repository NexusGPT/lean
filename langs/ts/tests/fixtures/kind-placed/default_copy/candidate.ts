type Row = { id: string; ctx: { url?: string } };
type Reply = { ok: boolean; json(): Promise<unknown> };
export class Lister {
  constructor(private readonly get: (path: string) => Promise<Reply>) {}
  private async rows(): Promise<Row[]> {
    const reply = await this.get('/rows');
    const payload = (await reply.json()) as { data?: Row[] } | undefined;
    const rows = payload?.data ?? [];
    return rows.flatMap((row) => {
      if (!row || typeof row !== 'object' || typeof row.id !== 'string') return [];
      return [{ ...row, ctx: row.ctx && typeof row.ctx === 'object' ? row.ctx : {} }];
    });
  }
  async find(url: string): Promise<string> {
    const hit = (await this.rows()).filter((row) => row.ctx.url === url);
    if (hit[0]) {
      return hit[0].id.length >= 3 ? 'long' : 'short';
    }
    return 'none';
  }
}
