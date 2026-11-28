type Row = { id: string; meta: { url?: string; size?: number } };
type Reply = { ok: boolean; json(): Promise<unknown> };
export class Lister {
  constructor(private readonly get: (path: string) => Promise<Reply>) {}
  private async rows(): Promise<Row[]> {
    const reply = await this.get('/rows');
    const payload = (await reply.json()) as { data?: Row[] } | undefined;
    const rows = payload?.data ?? [];
    return rows.flatMap((row) => {
      if (!row || typeof row !== 'object' || typeof row.id !== 'string') return [];
      return [{ ...row, meta: { ...(row.meta && typeof row.meta === 'object' ? row.meta : {}), seen: true } }];
    });
  }
  async find(url: string): Promise<string> {
    const hit = (await this.rows()).filter((row) => row.meta.url === url);
    if (hit[0]) {
      return hit.length >= 1 ? 'many' : 'one';
    }
    return 'none';
  }
}
