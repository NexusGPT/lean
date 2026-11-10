export function pageSize(): number {
  const v = Number(process.env.PAGE_SIZE);
  return Number.isInteger(v) && v >= 0 ? v : 20;
}
