// a helper of the package's tests: it registers a hook with the runner and names the store it resets
import { afterEach, vi } from 'vitest';

export function resetAfter(name: string): string {
  afterEach(() => {
    vi.clearAllMocks();
  });
  const label = name.trim();
  return label.length > 0 ? `reset:${label}` : 'reset:default';
}
