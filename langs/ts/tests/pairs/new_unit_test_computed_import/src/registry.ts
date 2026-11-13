export class Registry {
  private loaded = 0;

  async loadAll(names: string[]): Promise<number> {
    for (const name of names) {
      await import(`./plugins/${name}.js`);
      this.loaded++;
    }
    return this.loaded;
  }

  static label(name: string): string {
    return name ? `plugin:${name}` : 'plugin:none';
  }
}
