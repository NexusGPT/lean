// a unit whose guards compare what a package the checkout lacks (conf-kit: declared, not installed) answers: a member
// of the parsed document compared with a literal, and a name read through a helper looked up in a table the unit builds
// from the names it tests for. lean's world answers such a read from its menu (a handle, null, '', 0, ...), never one
// of those names, unless the test writer's draws meet the values the unit compares the read with
import { parse } from 'conf-kit';

const LEVELS = ['debug', 'info', 'warn'] as const;

function levelName(doc: { level?: { name: string } }): string | undefined {
  return doc.level ? doc.level.name : undefined;
}

function isLevel(name: string): boolean {
  return (LEVELS as readonly string[]).includes(name);
}

export function weightOf(text: string): number {
  const doc = parse(text);
  const table: Record<string, number> = {};
  LEVELS.forEach((level, i) => {
    table[level] = i + 1;
  });
  let w = 0;
  if (doc.format === 'strict') {
    w += 100;
  }
  const name = levelName(doc);
  if (name && isLevel(name) && table[name]) {
    w += table[name];
  }
  return w;
}
