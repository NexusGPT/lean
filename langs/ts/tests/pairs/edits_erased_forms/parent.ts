export class Reader {
  read(a: string): string;
  read(a: string | number): string {
    return String(a);
  }
}
