// the package's vitest setup: the runner loads it before every test file; it calls a package at its top level and
// registers a hook, so its requests are on the sandbox's trace before the unit's module loads
import { beforeEach } from 'vitest';
import { resetStore } from 'store-kit';

resetStore();

beforeEach(() => {
  resetStore();
});
