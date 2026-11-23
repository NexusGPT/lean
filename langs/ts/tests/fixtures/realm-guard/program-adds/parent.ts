// (design/realm-guard.md, the phase guards) the parent's init adds a member to a host prototype, the candidate's does not;
// read reports what it finds. init's text is the same on both sides (a module constant decides), read's differs only in form
const ADD = true;
export class Box {
  init(): void { if (ADD) (Array.prototype as any).tagX = 1; }
  read(): string { return typeof (Array.prototype as any).tagX; }
}
