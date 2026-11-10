// the rate service: asks the network
export async function fetchRate(currency: string): Promise<number> {
  const res = await fetch(`https://rates.example/${currency}`);
  return ((await res.json()) as { rate: number }).rate;
}
