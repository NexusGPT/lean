// a counter service built with two stores and its options record; its check asks both stores and refuses when either
// answers no, then, when told to need the ledger and the options enable none of the listed features, refuses again
export interface Store { get(id: string, owner: string): Promise<unknown> }
export interface Rules { permits(id: string, who: string, mode: { kind: string; reach: string }): Promise<boolean> }

export interface CounterOptions {
  ledgerOn: boolean;
  draftsOn: boolean;
  limit: number;
}

export class Counter {
  constructor(
    private readonly store: Store,
    private readonly rules: Rules,
    private readonly options: CounterOptions,
  ) {}

  async check(req: { params: { id: string; owner: string }; user: { id: string; role: string } }, needsLedger = false): Promise<void> {
    const { id, owner } = req.params;
    if (!(await this.store.get(id, owner)) || !(await this.rules.permits(id, req.user.id, { kind: 'read', reach: 'own' })))
      throw new Error('entry not found');
    if (needsLedger && !this.options.ledgerOn && !this.options.draftsOn)
      throw new Error('ledger not enabled');
  }
}
