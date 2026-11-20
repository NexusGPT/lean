// (lane m-hard-ask-world-holds, design/world-holds.md) an environment value is text or absent: the search sets it to a
// text the unit compares it with, or leaves it absent, and both find a true difference; it never sets it to null
import process from 'node:process';

// changed behaviour: the mode the candidate compares with is another text
export function mode(): number {
  return process.env.APP_MODE === 'production' ? 1 : 2;
}

// changed behaviour: the candidate's default when the level is absent
export function level(): string {
  return process.env.LOG_LEVEL ?? 'warn';
}

// refactor: `??` and a destructuring default agree on a value that is text or absent (they part only on null)
export function region(): string {
  const { REGION = 'eu' } = process.env;
  return REGION;
}
