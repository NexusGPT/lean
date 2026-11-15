/**
 * @flow
 */

export type Name = ?string;
export type Id = string;
export opaque type Ref<T> = null; // eslint-disable-line no-unused-vars

export function idOf(x: string): Id {
  return x;
}
