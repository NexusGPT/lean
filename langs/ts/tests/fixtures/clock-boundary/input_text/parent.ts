export interface Voucher {
  code: string;
  validUntil?: string;
}

// a voucher whose end time is not after the clock's reading is spent
export function isSpent(v: Voucher): string {
  if (!v.code) return 'none';
  if (v.validUntil && Date.parse(v.validUntil) <= Date.now()) return 'spent';
  return 'usable';
}
