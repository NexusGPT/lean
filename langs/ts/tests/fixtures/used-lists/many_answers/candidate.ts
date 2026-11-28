import type { Audit, Gate, Job, Marks, Need, Notes, Roll, Row, Trail } from './types';
function ownersOf(needs: Need[] | undefined, codes: ReadonlySet<string>, want: boolean): string[] {
  const out: string[] = [];
  for (const n of needs ?? []) if (codes.has(n.code) === want) for (const o of n.owners) if (o.role === 'lead' && o.level > 2) out.push(o.id);
  return out;
}
export class Dispatcher {
  constructor(
    private readonly gate: Gate,
    private readonly notes: Notes,
    private readonly marks: Marks,
    private readonly audit: Audit,
    private readonly trail: Trail,
    private readonly roll: Roll,
  ) {}
  async run(job: Job): Promise<{ rows: { ref: string; why?: string }[]; seen: number }> {
    const check = await this.gate.check(job.batch);
    const why = new Map<string, string>();
    for (const owner of ownersOf(job.needs, new Set(check.open), true)) {
      why.set(owner, 'held');
    }
    for (const owner of ownersOf(job.needs, new Set(check.cleared), false)) {
      why.set(owner, 'pending');
    }
    const tags = await this.notes.list(job.batch);
    const pins = await this.marks.list(job.batch);
    const a = await this.audit.run(job.batch);
    const t = await this.trail.run(job.batch);
    const { skipped } = await this.roll.apply(job.lots);
    return { rows: job.lots.map((ref) => ({ ref, why: why.get(ref) })), seen: tags.length + pins.length + a.seen.length + a.lost.length + t.codes.length + skipped.length };
  }
}
