// (lane w9g9, design/w9g9-jsx-tag.md) a unit that renders a component of a package the checkout lacks (icon-kit: declared,
// not installed) as a JSX tag: the tag is a name in the element tree, never a value the unit reads
import { Minus } from 'icon-kit';

export function Controls({ n }: { n: number }) {
  if (n < 0) throw new Error('negative');
  return <div className="controls">{n > 0 ? <Minus /> : <span>none</span>}</div>;
}
