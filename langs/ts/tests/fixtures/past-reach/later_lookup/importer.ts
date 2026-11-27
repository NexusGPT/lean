import type { BindResult, Context, Outcome } from './types';
interface Store { save(id: string): Promise<void> }
export class TagImporter { constructor(private readonly store: Store) {} async apply(ctx: Context, plan: { ids: string[] }): Promise<void> { for (const t of plan.ids) await this.store.save(t); } }
export class FolderImporter { constructor(private readonly store: Store) {} async apply(ctx: Context, plan: { ids: string[] }): Promise<void> { for (const t of plan.ids) await this.store.save(t); } async applyUpdates(ctx: Context, plan: { ids: string[] }): Promise<void> { await this.store.save(ctx.projectId); } }
export class DataTableImporter { constructor(private readonly store: Store) {} async apply(ctx: Context, plan: { ids: string[] }): Promise<void> { for (const t of plan.ids) await this.store.save(t); } }
export class VariableImporter { constructor(private readonly store: Store) {} async apply(ctx: Context, plan: { matched: string[] }): Promise<number> { for (const t of plan.matched) await this.store.save(t); return plan.matched.length; } }
export class CredentialImporter {
  constructor(private readonly store: Store) {}
  async apply(ctx: Context, request: unknown, plan: { candidates: unknown[] }): Promise<BindResult> {
    await this.store.save(ctx.projectId);
    return { bindings: {}, matched: [], stubbed: [], seeded: [], incomplete: [] };
  }
}
export class WorkflowImporter { constructor(private readonly store: Store) {} async apply(ctx: Context, plan: { items: { sourceWorkflowId: string }[] }, bindings: Record<string, string>): Promise<{ outcomes: Outcome[] }> { await this.store.save(ctx.projectId); return { outcomes: plan.items.map((i) => ({ sourceWorkflowId: i.sourceWorkflowId, status: 'created' as const, name: i.sourceWorkflowId })) }; } }
