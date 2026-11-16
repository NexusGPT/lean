import { describe, it, expect } from 'vitest';
import { readContentLength } from '../src/headers';

const bytes = (t: string) => [...t].map((c) => c.charCodeAt(0));
describe('readContentLength', () => {
  it('reads the length of a full header block', () => {
    expect(readContentLength(bytes('Content-Length: 12\r\n\r\n{"id":1}'))).toBe(12);
  });
});
