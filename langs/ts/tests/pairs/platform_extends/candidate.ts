// a class of the program that extends a host class (design/w9co-platform-globals.md): the module reads HTMLElement
// while it loads, so no unit of the file runs where the sandbox holds no HTMLElement
export class Badge extends HTMLElement {
  count = 0;
  bump(n: number): number {
    this.count += n;
    this.setAttribute("data-count", String(this.count));
    return this.count;
  }
}

// the class's own state, through the host's members
export function badge(n: number): number {
  const b = new Badge();
  b.bump(2);
  return b.bump(n);
}

// an instance the program made is an instance of the host class; a plain object is not
export function isBadge(n: number): boolean {
  const v: unknown = n > 3 ? new Badge() : {};
  return v instanceof HTMLElement;
}

// two requests of the host in an order
export function mark(on: boolean): number {
  const b = new Badge();
  b.toggleAttribute("hidden", on);
  b.setAttribute("role", "status");
  return b.count;
}

// a declared member written then read: the program's own value
export function label(t: string): string {
  const b = new Badge();
  b.title = t;
  return b.title;
}
