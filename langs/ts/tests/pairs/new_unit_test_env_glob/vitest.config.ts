import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { environment: 'node', environmentMatchGlobs: [['__tests__/**', 'jsdom']] } });
