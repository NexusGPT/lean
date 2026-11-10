// (lane w9g31) a unit no parent holds whose parameter holds a record of `unknown` values: the declaration admits every
// value at `server.command`, as `unknown` does, but lean marked only a whole parameter so; the search's shaped input
// (`{ server: { command: 'lean' } }`, the compared member of `typeof command !== 'string'`) was answered 'unknown' by
// the declaration reading, no call of it closed, and `return command.trim()` was never reached
export function commandOf(input: { server: Record<string, unknown> }): string {
  const command = input.server.command;
  if (typeof command !== 'string') {
    throw new Error('command must be a string');
  }
  return command.trim();
}
