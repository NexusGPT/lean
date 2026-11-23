// (design/realm-guard.md, the phase guards) this side adds nothing: its read must never see the parent's member
// read reports what it finds. init's text is the same on both sides (a module constant decides), read's differs only in form
const ADD = false;
export class Box {
  init(): void { if (ADD) (Array.prototype as any).tagX = 1; }
  read(): string { return String(typeof (Array.prototype as any).tagX); }
}
