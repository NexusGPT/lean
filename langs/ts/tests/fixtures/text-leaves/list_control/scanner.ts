export class Scanner {
  parts: string[] = [];
  pos: number = 0;
  peekWord(): boolean { return false; }
  skipSpaces(): void {}
  expect(ch: string, required: boolean): void {}
}
