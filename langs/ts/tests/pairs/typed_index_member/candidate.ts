type Cell = { amount: number };
type Catalog = { expanded: boolean; fields: Record<string, Cell>; expand(): Catalog };
export function read(book: Catalog) {
  const view = book.expanded ? book.expand() : book;
  const entry = view.fields.selected;
  const amount = entry.amount;
  return amount + 2;
}

export function impossible(rows: Record<string, null>) {
  const cell = rows.selected;
  if (cell != null) {
    return 2;
  }
  return 0;
}
