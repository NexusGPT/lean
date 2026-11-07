// a helper whose load asks a builtin with the file's own place (as n8n's langsmith-tracing.ts: `createRequire(__filename)`):
// the loader binds __filename to this file's path, and the test's runner gives the same file the same place
import { createRequire } from 'node:module';

const hostRequire = createRequire(__filename);

export const NAME = 'tracer';

export function versionOf(name: string): string {
  return String(hostRequire(`${name}/package.json`).version);
}
