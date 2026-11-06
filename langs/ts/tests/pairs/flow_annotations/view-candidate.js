/**
 * A JavaScript component file with Flow annotations and JSX: the sandbox reads it as `.tsx`, where its elements parse.
 *
 * @flow
 */
import * as React from 'react';

type Props = {|
  +count: number,
|};

export function badgeText(count: number): string {
  if (count >= 99) {
    return '99+';
  }
  return String(count);
}

export function Badge({count}: Props): React.Node {
  return <span className="badge">{badgeText(count)}</span>;
}
