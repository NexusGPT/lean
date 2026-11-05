// A library and a program: its functions are imported by the tests, and run as the entry it listens.
import { realpathSync } from 'node:fs';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const DEFAULT_PORT = 9999;

export function eventLine(event: { event?: unknown; properties?: unknown } | null): string {
  const name = event && typeof event.event === 'string' ? event.event : 'unknown';
  const count = event && event.properties && typeof event.properties === 'object' ? Object.keys(event.properties).length : 0;
  return count > 0 ? `${name} (${count} properties)` : name;
}

async function main() {
  const { values } = parseArgs({ args: process.argv.slice(2), options: { port: { type: 'string' } } });
  const port: number = Number(values.port ?? DEFAULT_PORT);
  const server = http.createServer((req, res) => { res.end(); });
  await new Promise((resolve) => server.listen(port, resolve));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  await main();
}
