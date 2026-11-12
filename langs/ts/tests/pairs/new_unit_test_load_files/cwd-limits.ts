// (lane hs-load-files) a file named relative to the working directory: lean's /app, no file of the project
import { readFileSync } from 'node:fs';

function read(): { max?: number } {
  try {
    return JSON.parse(readFileSync('limits.json', 'utf8'));
  } catch {
    return {};
  }
}

export const CWD_LIMITS = read();
