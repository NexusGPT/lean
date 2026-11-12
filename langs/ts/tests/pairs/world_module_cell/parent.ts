// A guard against runaway nesting: the module counts how deep the program has entered, and the check names the scope
let depth = 0;
let scope: string | null = null;

export function enter(name: string): void { depth += 1; scope = name; }
export function leave(): void { depth -= 1; if (depth === 0) scope = null; }

export function check(): string {
  if (depth > 10) {
    return `nesting too deep in ${scope}`;
  }
  return 'ok';
}
