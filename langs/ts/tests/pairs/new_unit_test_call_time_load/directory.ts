// loaded by the unit's call, not by its module: its top level connects once per load
import { connect } from 'db-kit';

const conn = connect('users');

export function lookup(id: string): string | undefined {
  return conn.get(id) ? `user ${id}` : undefined;
}
