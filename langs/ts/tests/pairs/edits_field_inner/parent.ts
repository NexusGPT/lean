export interface Repo { save(rec: { id: string; at: number }): number }
export class Service {
  constructor(private repo: Repo) {}
  store = (id: string): number => {
    const rec = {
      id,
      at: id.length,
    };
    return this.repo.save(rec);
  };
}
