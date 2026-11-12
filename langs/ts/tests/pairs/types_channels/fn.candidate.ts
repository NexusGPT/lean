export interface Handler {
  name: string;
  (x: number): void;
}
