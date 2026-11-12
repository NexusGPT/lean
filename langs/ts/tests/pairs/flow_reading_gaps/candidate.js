/**
 * @flow
 */
import * as React from 'react';

type Props = {| count: number, label: string |};

function wrap(f: any): any {
  return f;
}

class Counter {
  _count: number = 0;
  set count(value: number): void {
    this._count = value;
  }
}

export function badge(props: Props): string {
  const c = new Counter();
  c.count = props.count;
  return c._count > 99 ? '99+' : props.label + c._count;
}

function Hint(): React.Node {
  return <p>Open the menu Settings -> Badges to change it.</p>;
}

export const prepare = (undefined as any as (Error, Array<string>) => string);

export default wrap(Hint) as component();
