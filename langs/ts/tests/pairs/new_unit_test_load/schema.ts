import { s } from 'schema-kit';

// a schema the module builds at load by calling the package
export const userSchema = s.object({ name: s.string(), age: s.number().int() });
