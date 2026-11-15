function column(_opts: { name: string; fallback: () => string }): PropertyDecorator {
  return () => {};
}

export class Entry {
  @column({ name: 'label', fallback: () => 'empty' })
  label!: string;

  constructor(@column({ name: 'arg', fallback: () => 'a' }) _x: string) {}
}
