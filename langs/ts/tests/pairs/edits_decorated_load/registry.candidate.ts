export const columns: Array<[string, number]> = [];
export function Col(width: number) {
  return (_target: object, key: string): void => { columns.push([key, width]); };
}
