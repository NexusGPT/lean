export class Reader {
  read(a: string): string;
  read(a: number): string;
  read(a: string | number): string {
    return String(a);
  }
}
