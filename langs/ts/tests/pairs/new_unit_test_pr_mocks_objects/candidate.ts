export interface Item { id: string; name: string }
export interface Repo {
  find(id: string): Promise<Item | null>;
  save(item: Item): Promise<void>;
}

export class Renamer {
  constructor(private readonly repo: Repo) {}

  async rename(id: string, name: string): Promise<boolean> {
    const item = await this.repo.find(id);
    if (!item) return false;
    await this.repo.save({ ...item, name });
    return true;
  }
}
