// (lane w9g7, design/w9g7-replay-and-sparse-lists.md) units that read a list a package the checkout lacks answers (rows-sdk:
// declared, not installed) far into its indices: at an index no array length holds, and at one a thousand in
import { query } from 'rows-sdk';

export function far(sql: string): number {
  if (sql.length === 0) throw new Error('no query');
  const rows = query(sql);
  return rows[4294967296] ? 1 : 0;
}

export function near(sql: string): number {
  if (sql.length === 0) throw new Error('no query');
  const rows = query(sql);
  return rows[1000] ? 1 : 0;
}
