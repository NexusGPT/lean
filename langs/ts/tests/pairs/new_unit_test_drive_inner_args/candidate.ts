// units no parent holds that hand out a function whose argument is a record holding a handle (a service field): lean
// draws the record by its declared type and the field as its own handle (`drive#0.arg0.account`); the test passes the
// record with that field restated as the literal of the reads the drive made of it (design/hs-fn-drive-args.md). The
// unit's own type says `Function`: the drive's declaration is the arrow's (design/hs-fn-drive.md)
export interface Account {
  id: string;
  balance(): number;
}
export interface Charge {
  account: Account;
  amount: number;
}
export function makeCharger(limit: number): Function {
  return (charge: Charge) => {
    if (charge.account.balance() < charge.amount) return 'declined';
    if (charge.amount > limit) return 'review';
    return 'ok';
  };
}
