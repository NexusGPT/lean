// the package's own test: it names its source by the bare name, which the package's loader resolves
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { shift } from './shift';

describe('shift', () => {
  it('adds', () => { assert.equal(shift(1, 2), 3); });
});
