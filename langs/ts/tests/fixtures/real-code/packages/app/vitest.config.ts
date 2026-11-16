import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@fx/fork': path.resolve(__dirname, '../fork/impl.js') } },
});
