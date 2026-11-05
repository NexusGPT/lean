// (lane w9do) a module constant a call of a behavioural model set at load (os.homedir): no test restates the call's answer
// at load, so the case keeps its refusal, now naming the call
import { homedir } from 'node:os';
import { FeatureFlag } from '@acme/flags';

const CLOUD = FeatureFlag.CLOUD_AGENTS;
const DATA_DIR = `${homedir()}/.acme`;

export function dataFile(name: string): string {
  return `${DATA_DIR}/${name}`;
}

export function homeFlag(): unknown {
  return CLOUD;
}
