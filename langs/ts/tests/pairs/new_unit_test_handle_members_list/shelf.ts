// a unit that reads a collection a package the checkout lacks (shelf-sdk: declared, not installed) answers both by name
// (its title) and as a list (its elements, each read by name)
import { openShelf } from 'shelf-sdk';

export function summary(name: string): string {
  if (name.length === 0) throw new Error('no shelf');
  const shelf = openShelf(name);
  const labels: string[] = [];
  for (const book of shelf) labels.push(String(book.label));
  return `${String(shelf.title)}: ${labels.join(', ')}`;
}
