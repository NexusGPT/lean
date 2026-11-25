export class Index {
  constructor(private values: Record<string, string>) {}
  read(key: string) { return this.values[key]; }
}
