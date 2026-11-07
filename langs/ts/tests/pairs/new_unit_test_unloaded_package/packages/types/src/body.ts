// a class of another workspace package, reached by the unit through `import type` alone (the compiler erases the import,
// so the unit's load never links this file): a method reads a package binding as a value (`instanceof`, as n8n-workflow's
// isObjectEmpty reads form-data's FormData), a read no trap sees. The package is linked only when this file loads
import FormData from 'pkg-form';

export class Body {
  fields: Record<string, string> = {};
  isEmpty(): boolean {
    if ((this as unknown) instanceof FormData) return false;
    return Object.keys(this.fields).length === 0;
  }
}
