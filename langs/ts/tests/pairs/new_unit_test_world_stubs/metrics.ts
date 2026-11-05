// a unit that reads an environment value and a package the checkout lacks (metrics-sdk: declared, not installed): the
// package's factory answers a client, a handle of lean's world, and the unit calls the client. The test restates both:
// the variable set as lean's process answered it, the factory stubbed to answer an object of the client's members
import { createClient } from 'metrics-sdk';

export function track(event: string, count: number): string {
  const prefix = process.env.METRICS_PREFIX ?? 'app';
  const client = createClient({ prefix });
  const name = `${prefix}.${event}`;
  if (count > 1) {
    client.increment(name, count);
  } else {
    client.send(name);
  }
  return name;
}
