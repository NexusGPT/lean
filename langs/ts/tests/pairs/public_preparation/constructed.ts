export class Index {
  constructor(private values: Record<string, string>) {}
  read(key: string): string | undefined { return this.values[key]; }
}
