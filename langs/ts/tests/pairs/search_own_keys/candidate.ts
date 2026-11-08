// A formatter lists the labels of a failure it prints. A failure that wraps another (one that owns `cause`) has that
// label listed too; the declared type does not declare it, so no draw holds it, and only the own-property test decides
export interface Failure { name: string; message: string }

export function labelsOf(err: Failure): string[] {
  const labels: string[] = [];
  if (err.name.length > 0) labels.push('title');
  if (err.message.length > 0) labels.push('text');
  if (Object.prototype.hasOwnProperty.call(err, 'cause') && !labels.includes('cause')) {
    labels.unshift('cause');
  }
  return labels;
}
