// a repository class of another workspace package (as @n8n/typeorm's Repository), reached by the unit through
// `import type` alone: its method's body reaches the global store
import { registry, scopeName } from './store';

export class Repo {
  count(name: string): number {
    return registry().get(name) ?? 0;
  }
}

export class Scoped {
  where(): string {
    return scopeName();
  }
}
