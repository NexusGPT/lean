// A planner that sorts the items a caller hands it against the rows a store holds for their ids: an item the store
// does not know is new, one another owner holds is foreign, the rest are kept
interface Row { id: string; owner: string }
interface Rows { byIds(ids: string[]): Promise<Row[]> }

export class Planner {
  constructor(private rows: Rows) {}

  async plan(owner: string, items: { id: string }[]): Promise<string[]> {
    const found = new Map((await this.rows.byIds(items.map((i) => i.id))).map((r) => [r.id, r]));
    const out: string[] = [];
    for (const item of items) {
      const row = found.get(item.id);
      if (!row) {
        out.push(`new ${item.id}`);
        continue;
      }
      if (row.owner !== owner) {
        out.push(`foreign ${item.id}`);
        continue;
      }
      out.push(`kept ${item.id}`);
    }
    return out;
  }
}
