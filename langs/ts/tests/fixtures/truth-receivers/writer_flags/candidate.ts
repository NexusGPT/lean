// a class member whose last statement runs only when two services held by the receiver both answer, the flag parameter
// is true, and six members read through a settings field of `this` are all falsy
export interface Settings { queueOn: boolean; plansOn: boolean; notesOn: boolean; tagsOn: boolean; linksOn: boolean; pinsOn: boolean }

export interface Shelf { lookup(id: string, owner: string): Promise<unknown> }
export interface Gate { allows(id: string, owner: string, mode: { live: boolean }): Promise<boolean> }

export class Desk {
  constructor(
    private readonly shelf: Shelf,
    private readonly gate: Gate,
    private readonly settings: Settings,
  ) {}

  async guard(req: { params: { id: string; owner: string }; user: { id: string } }, strict = false): Promise<void> {
    const { id, owner } = req.params;
    if (!(await this.shelf.lookup(id, owner)) || !(await this.gate.allows(id, req.user.id, { live: true })))
      throw new Error('no such desk');
    if (
      strict &&
      !this.settings.queueOn &&
      !this.settings.plansOn &&
      !this.settings.notesOn &&
      !this.settings.tagsOn &&
      !this.settings.linksOn &&
      !this.settings.pinsOn
    )
      throw new Error('features are off');
  }
}
