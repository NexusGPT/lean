export function dropKey(o: { k?: number }): number { const c = { ...o }; delete c.k; return Object.keys(c).length + 0; }
