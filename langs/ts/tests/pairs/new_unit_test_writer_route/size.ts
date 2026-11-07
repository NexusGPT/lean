// an unexported unit whose one exported caller hands it a constant: the caller's calls complete only the branch that
// constant takes, while the unit's own drawn calls (a test that imports it under the export the proposal adds, lane
// w9dq) complete both
function sizeOf(n: number): string {
  if (n > 100) {
    return 'big';
  }
  return 'small';
}

export function label(name: string): string {
  return `${name}: ${sizeOf(1)}`;
}
