// a store the program keeps on the global object, held under a const alias whose every use is a member read or write (as
// typeorm's getMetadataArgsStorage keeps its metadata on `global`): the same object, read through the same trap
declare const global: Record<string, unknown>;

export function registry(): Map<string, number> {
  const scope = global as any;
  if (!scope.__fxRegistry) scope.__fxRegistry = new Map<string, number>();
  return scope.__fxRegistry;
}

// the global object held under an alias and handed on as a value: no trap sees what the callee does with it
export function scopeName(): string {
  const scope = global as any;
  return describe(scope);
}
function describe(v: unknown): string {
  return typeof v === 'object' && v !== null ? 'object' : 'other';
}
