// (lane hs-cov-newcode) a unit handed the platform's RegExp: what it returns depends on whether the pattern matches
export function highlight(label: string, search: RegExp): string {
  const match = search.exec(label);
  if (match === null) {
    return label;
  }
  const start = match.index;
  const stop = start + match[0].length;
  return `${label.slice(0, start)}[${label.slice(start, stop)}]${label.slice(stop)}`;
}
