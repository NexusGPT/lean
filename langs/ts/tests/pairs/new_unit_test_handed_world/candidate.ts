// (lane m-world-restate) a function a unit hands to a call of the world: a member its class inherits from a package's
// class runs a transaction with the unit's callback and answers a promise once the work settled
import { Repository } from 'store-kit';

export interface Entry { id: string; sources: string[] }

export class SourceRepository extends Repository<Entry> {
  // the members the package's class gives, as its declaration types them (a test stubs them on the object it builds)
  declare runInTransaction: <R>(ctx: unknown, work: (manager: any, inner: unknown) => Promise<R>) => Promise<R>;
  declare findBy: (where: unknown) => Promise<Entry[]>;

  private async claim(id: string, sources: string[], ctx: unknown): Promise<boolean> {
    const rows = await this.findBy({ id, ctx });
    return rows.length >= sources.length;
  }

  async addSources(id: string, sources: string[], ctx: unknown): Promise<Entry | null> {
    return await this.runInTransaction(ctx, async (manager: any, inner: unknown) => {
      if (!(await this.claim(id, sources, inner))) return null;
      const refreshed = await manager.update({ id }, { seenAt: new Date() });
      if ((refreshed.affected ?? 0) === 0) return null;
      return await manager.findOneBy({ id });
    });
  }
}
