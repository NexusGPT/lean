// a unit that measures and indexes the rows a package the checkout lacks (rows-sdk: declared, not installed) answers
import { query } from 'rows-sdk';

export function firstAndLast(sql: string): string {
  if (sql.length === 0) throw new Error('no query');
  const rows = query(sql);
  if (rows.length === 0) return 'none';
  return `${rows[0].id}-${rows[rows.length - 1].id}`;
}
