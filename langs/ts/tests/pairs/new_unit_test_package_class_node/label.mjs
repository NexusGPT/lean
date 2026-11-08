// (lane hs-package-class) the node:test dialect with module mocks: a unit that constructs a class of a package the
// checkout lacks (store-client: declared, not installed) and calls two members of the instance; the test registers the
// package with mock.module, its class a mock constructor whose instance is an object of lean's answers
import { StoreClient } from 'store-client';

export async function labelOf(id, region) {
  const client = new StoreClient({ region, retries: 2 });
  const found = await client.exists(id);
  if (!found) {
    return 'missing';
  }
  const size = await client.size(id);
  return size > 100 ? `${id}: large` : `${id}: small`;
}
