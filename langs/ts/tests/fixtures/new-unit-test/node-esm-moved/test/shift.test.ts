// the package's own test: it names its source by the whole file name, as node's loader needs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { shift } from '../src/shift.ts';

describe('shift', () => {
  it('adds', () => { assert.equal(shift(1, 2), 3); });
});
