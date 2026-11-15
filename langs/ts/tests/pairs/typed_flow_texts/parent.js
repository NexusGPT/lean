/**
 * @flow
 */

export type Name = ?string;
export opaque type Id = string;
export opaque type Ref<T> = null; // eslint-disable-line no-unused-vars

export function idOf(x: string): Id {
  return x;
}
