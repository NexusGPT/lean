import { vi } from 'vitest';
vi.mock('host-kit', () => ({ window: { show: () => undefined } }));
