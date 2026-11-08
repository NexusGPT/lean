// (lane hs-package-class) units that construct a class of a package the checkout lacks (store-client: declared, not
// installed), call two members of the instance and return from their answers: one constructs it in the call, the other's
// receiver constructs it in its constructor. The test stubs the class as it stubs a function of the package: a mock
// constructor whose instance is an object of lean's answers to the members the unit called
import { StoreClient } from 'store-client';

export async function labelOf(id: string, region: string): Promise<string> {
  const client = new StoreClient({ region, retries: 2 });
  const found = await client.exists(id);
  if (!found) {
    return 'missing';
  }
  const size = await client.size(id);
  return size > 100 ? `${id}: large` : `${id}: small`;
}

export class Catalog {
  private readonly client: StoreClient;

  constructor(private readonly region: string) {
    this.client = new StoreClient({ region });
  }

  async count(prefix: string): Promise<number> {
    if (prefix.length === 0) {
      return 0;
    }
    const open = await this.client.exists(prefix);
    if (!open) {
      return -1;
    }
    const n = await this.client.size(prefix);
    return n + 1;
  }
}
