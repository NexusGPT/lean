export interface Rec { n: number; tags: string[] }
// a callee that writes what it is handed: lane B records the write, so no callee fact holds and lane A keeps its
// read-after-call refusal (design/w8e-callee-facts.md); lane B decides the pair alone
export function touch(rec: Rec): void { rec.tags.length = 0; }
