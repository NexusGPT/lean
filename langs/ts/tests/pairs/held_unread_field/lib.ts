// another module: the store of live records, and the code that reads their fields
export interface Live { id: string; queue: string[]; note: string }
const store = new Map<string, Live>();
export function liveOf(id: string): Live { let l = store.get(id); if (!l) { l = { id, queue: [], note: '' }; store.set(id, l); } return l; }
export function queueOf(id: string): string { return JSON.stringify(liveOf(id).queue); }
