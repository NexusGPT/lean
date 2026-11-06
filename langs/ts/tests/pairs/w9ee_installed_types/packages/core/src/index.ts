// the workspace package's source: what the repository's own build and its tests read
export function tag(id: string): string { return `src:${id}`; }
