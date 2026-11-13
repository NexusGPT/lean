import { join } from 'node:path';

export const APP_DIR = join(__dirname, '..');
export const manifestPath = join(APP_DIR, 'package.json');
export const DEFAULT_LIMIT = 20;
