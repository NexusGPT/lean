// a unit that asks a package the checkout lacks (doc-sdk: declared, not installed) for a document and walks its nodes,
// asking the package of each: lean answers the document with a value on some draws and with one of its handles on
// others, whose nodes iterate as the handle's drawn elements; a call of the package faults on a seeded draw
import { parse, isItem } from 'doc-sdk';

export function countItems(src: string): number {
  if (src.length === 0) throw new Error('empty source');
  const doc = parse(src);
  let n = 0;
  for (const node of doc.nodes) {
    if (isItem(node)) n++;
  }
  return n;
}

// the same document read for its size: a handle's nodes have a drawn length no read records, so a case on a handle holds
// an outcome the test's literal does not give, while a document lean answered as a value is restated whole, and a fault
// lean seeded at the package's call is the stub's own throw
export function sizeOf(src: string): number {
  if (src.length === 0) throw new Error('empty source');
  const doc = parse(src);
  if (!isItem(src)) return -1;
  return doc?.nodes?.length ?? 0;
}

// a unit no export names, tested through its exported caller, which walks the document's nodes as countItems does: the
// caller's calls on a handle (a fault met past it included) are no case of the test, its calls on a value are
function label(n: number): string {
  return n > 1 ? 'many' : 'one';
}
export function describeDoc(src: string): string {
  if (src.length === 0) throw new Error('empty source');
  const doc = parse(src);
  let n = 0;
  for (const node of doc.nodes) {
    if (isItem(node)) n++;
  }
  return label(n);
}
