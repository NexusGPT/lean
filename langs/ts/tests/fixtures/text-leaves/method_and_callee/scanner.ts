export class Scanner {
  text: string = '';
  pos: number = 0;
  lenient: boolean = false;
  peekWord(): boolean { return false; }
  skipSpaces(): void {}
  expect(ch: string, required: boolean): void {}
}
