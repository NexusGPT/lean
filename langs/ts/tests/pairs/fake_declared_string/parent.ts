// (lane w9ep) a value of the world (the call of a package the checkout lacks) handed to Node's path at load, where path
// declares a string: the handle stands for the string the world holds there
import path from 'node:path';
import { settingsPath } from 'config-kit';

const dir = path.dirname(settingsPath());

export function fileFor(name: string): string {
  return path.join(dir, name + '.json');
}
