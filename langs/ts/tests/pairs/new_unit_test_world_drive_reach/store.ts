import { Stamp } from 'doc-db';
import type { Db, Tx } from 'doc-db';

export class Store {
  private readonly db: Db;

  constructor(db: Db) {
    this.db = db;
  }

  async create(id: string, title: string): Promise<boolean> {
    const ref = this.db.ref(id);
    try {
      return await this.db.transact(async (tx: Tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) {
          tx.set(ref, { title, at: Stamp.now() });
          return true;
        }
        return false;
      });
    } catch (error) {
      console.error('create failed:', id);
      throw error;
    }
  }
}
