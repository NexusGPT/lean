// the package's vitest setup: the runner loads it before every test file, so its hook resets the store before each test
import { beforeEach, vi } from 'vitest';
import { resetStore } from 'store-kit';

beforeEach(() => {
  resetStore();
  vi.restoreAllMocks();
});
