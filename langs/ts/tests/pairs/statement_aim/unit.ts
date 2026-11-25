type Level = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
function selected(row: { start: Level; end: Level }): string[] {
  return row.start === 5 && row.end === 3 ? ['enabled'] : [];
}
export function first(row: { start: Level; end: Level }): string | undefined {
  for (const value of selected(row)) {
    return value;
  }
}
