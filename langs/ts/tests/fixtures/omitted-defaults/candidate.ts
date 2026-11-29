// a vault whose reader serves one shelf only, then takes a flag with a default: by default a missing entry is an error,
// and a caller may ask for an empty answer instead
export class Vault {
  constructor(private readonly store: { get(id: string): Promise<string | undefined> }) {}

  async open(shelf: string, id: string, mustExist: boolean = true): Promise<string> {
    if (shelf !== 'main-shelf') {
      throw new Error('unknown shelf ' + shelf);
    }
    const found = await this.store.get(id);
    if (found === undefined && mustExist) {
      throw new Error('no entry ' + id);
    }
    return found ?? '';
  }
}
