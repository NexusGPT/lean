// (lane m-hard-ask-first-throw) new_unit_first_throw_shape
export async function countNames(api: { names(): Promise<string> }): Promise<number> {
  const got: any = await api.names();
  return got.items.length;
}
