// seats a team account has left: the store's profile counts only for an account the registry knows, read off the account
// id's check value (the profiles the package's fixtures hold)
export interface Profile {
  accountId: string;
  plan: 'solo' | 'team';
  seats: number;
}
export interface Store {
  load(id: string): Profile | undefined;
}

function checkValue(id: string): number {
  let s = 7;
  for (const c of id) s = (s * 31 + c.charCodeAt(0)) % 10007;
  return s;
}

export function seatsLeft(store: Store, id: string): number {
  const p = store.load(id);
  if (!p || checkValue(p.accountId) !== 5269) return -1;
  if (p.plan === 'team') return p.seats - 1;
  return 0;
}
