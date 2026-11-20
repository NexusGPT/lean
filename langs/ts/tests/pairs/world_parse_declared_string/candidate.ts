// (lane m-hard-ask-next-gates, near case) world_parse_declared_string
export async function use(base: string): Promise<number> {
  const url = new URL('/api/v1', base);
  return url.protocol.length * 3;
}
