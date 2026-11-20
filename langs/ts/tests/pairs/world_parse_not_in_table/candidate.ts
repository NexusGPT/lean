// (lane m-hard-ask-next-gates, near case) world_parse_not_in_table
export async function use(api: any): Promise<number> {
  const n = BigInt(await api.count());
  if (n < 100n) return 0;
  return Number(n) * 3;
}
