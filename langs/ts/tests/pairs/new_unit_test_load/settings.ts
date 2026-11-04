import { existsSync, readFileSync } from 'node:fs';

function read(): { max?: number } {
  try {
    return existsSync('settings.json') ? JSON.parse(readFileSync('settings.json', 'utf8')) : {};
  } catch {
    return {};
  }
}

// a value read from the file system at load
export const settings = read();
