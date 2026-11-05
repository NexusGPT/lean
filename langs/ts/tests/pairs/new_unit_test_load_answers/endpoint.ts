// (lane w9do) the cline#13857 shape: the file's load reads a package's enum member and links settings.ts, whose constants
// the environment set at load; the unit reads those constants
import { FeatureFlag } from '@acme/flags';
import { HOST, PORT } from './settings';

const CLOUD = FeatureFlag.CLOUD_AGENTS;

export function endpoint(route: string): string {
  const host = HOST === '0.0.0.0' ? '127.0.0.1' : HOST;
  return `http://${host}:${PORT}/${route}`;
}

export function cloudFlag(): unknown {
  return CLOUD;
}
