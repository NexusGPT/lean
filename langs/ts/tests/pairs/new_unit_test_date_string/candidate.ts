// (lane w9em) a string the unit parses as a date, through a function of its file: an expiry in the past, one in the
// future and one no date parser reads take three different returns (the cline#13857 send shape: isExpiredRecord)
export interface Grant { id: string; expiresAt?: string }

function expiryOf(grant: Grant): number {
  return grant.expiresAt ? Date.parse(grant.expiresAt) : Number.NaN;
}

export function access(grant: Grant): string {
  const at = expiryOf(grant);
  if (!Number.isFinite(at)) return 'no expiry';
  if (at <= Date.now()) return 'expired';
  return 'open';
}
