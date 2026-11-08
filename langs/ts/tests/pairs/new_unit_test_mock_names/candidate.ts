// (lane hs-load-closers-2, design/hs-load-closers-2-mock-names.md) the test mocks wire-kit for the call's `post`; another
// module of the graph binds `retry` of it, so the mock holds that name, or that module's import fails against it
import { post } from 'wire-kit';
import { again } from './client';

export function ping(x: number): number {
  if (x < 0) return -1;
  return post(`/ping/${x}`) === 'ok' ? 1 : typeof again === 'function' ? 2 : 3;
}
