const table: string[] = [];
function nameAs(label: string) {
  return function register(ctor: Function): void {
    table.push(label);
    (globalThis as any).registeredKinds = table;
  };
}
@nameAs('next')
export class Entry {}
console.log((globalThis as any).registeredKinds.join(','));
