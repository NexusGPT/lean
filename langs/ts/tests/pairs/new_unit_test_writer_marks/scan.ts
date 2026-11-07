// a unit that calls one member after another of a document a package the checkout lacks (doc-kit: declared, not
// installed) answers. lean's world answers an untyped member from its menu (a handle, null, '', 0, false, ...); a
// member the running statement calls is answered callable (fake.mjs calledHere), but only when the run carries the
// running statement, so the test writer's draws reach the last statements only under the statement marks
import { open } from 'doc-kit';

export function scan(text: string): number {
  const doc = open(text);
  doc.normalize();
  doc.trimLines();
  doc.indexWords();
  doc.indexLinks();
  doc.resolveRefs();
  doc.collectHeadings();
  doc.checkSpelling();
  doc.close();
  return text.length;
}
