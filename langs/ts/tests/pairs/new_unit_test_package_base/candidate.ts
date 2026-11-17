// (lane m-world-restate) a repository class extending a class of a package the checkout lacks: its method calls a member
// it inherits from the package's class (`this.find`), which lean's world answers
import { Repository } from 'store-kit';

export interface Entry { id: string; agentId: string; deletedAt: string | null }

export class EntryRepository extends Repository<Entry> {
  async countActive(agentId: string): Promise<number> {
    const rows = await this.find({ where: { agentId } });
    let n = 0;
    for (const row of rows) {
      if (row.deletedAt === null) n += 1;
    }
    return n;
  }
}

// a repository with its own constructor and an own method beside the inherited one (`this.findOne`)
export class LogRepository extends Repository<Entry> {
  constructor(private readonly table: string) {
    super();
  }

  private label(id: string): string {
    return `${this.table}:${id}`;
  }

  async latest(agentId: string): Promise<string | null> {
    const row = await this.findOne({ where: { agentId } });
    if (!row) {
      return null;
    }
    return this.label(row.id);
  }
}
