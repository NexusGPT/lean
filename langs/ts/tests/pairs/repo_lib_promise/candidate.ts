// The folder's tsconfig.json is a solution: it lists no file and references tsconfig.app.json, the project that
// covers this one (target and lib ES2022). Read with the solution's own options (no target: ES5, no lib), an async
// function would be TS2705 (no Promise constructor in ES5's lib), an error the repository never meets.

export async function joined(xs: string[]): Promise<string> {
  let out = "";
  for (const x of xs) out = out + x;
  return out;
}

export async function greet(name: string): Promise<string> {
  return "hello " + name;
}

// the class-field emit mode follows the covering project's target (ES2022: useDefineForClassFields, common.mjs
// classFieldsDefine): every declared field is defined before the constructor's body runs, so Note's optional tag,
// which nothing stores, is the key holding undefined. Read with the solution's options (ES5) the key would be missing.
export class Note {
  text: string;
  tag?: string;
  constructor(text: string) {
    this.text = text;
  }
}

export function made(t: string): Note {
  const n = new Note(t);
  n.tag = undefined;
  return n;
}
