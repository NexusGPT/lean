import "./extension";
export function read(value: string): number { return (String.prototype as any).measureWidth.call(value) + 0; }
