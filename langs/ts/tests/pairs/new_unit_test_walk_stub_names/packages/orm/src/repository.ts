// a repository class of another workspace package (as @n8n/typeorm's EntityManager), reached by the unit through
// `import type` alone: the unit's load never links this file; a method names Date as a value (`instanceof`)
export class Repository {
  find(criteria: unknown): string {
    return criteria instanceof Date ? 'by date' : 'by key';
  }
}
