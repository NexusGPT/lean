import { fetchRate } from './rates';

export async function convert(amount: number, currency: string): Promise<number> {
  const rate = await fetchRate(currency);
  return Math.round(amount / rate);
}
