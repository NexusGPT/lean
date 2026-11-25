import { waitForDeadline } from './wait';
export async function observe(value: number): Promise<number> {
  await waitForDeadline();
  return value + 1;
}
