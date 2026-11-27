import type { BindResult, Context } from './types';
interface Store { save(id: string): Promise<void> }
export class TagImporter { constructor(private readonly store: Store) {} async apply(ctx: Context, plan: { ids: string[] }): Promise<void> { for (const t of plan.ids) await this.store.save(t); } }
export class FolderImporter { constructor(private readonly store: Store) {} async apply(ctx: Context, plan: { ids: string[] }): Promise<void> { for (const t of plan.ids) await this.store.save(t); } async applyUpdates(ctx: Context, plan: { ids: string[] }): Promise<void> { await this.store.save(ctx.projectId); } }
export class DataTableImporter { constructor(private readonly store: Store) {} async apply(ctx: Context, plan: { ids: string[] }): Promise<void> { for (const t of plan.ids) await this.store.save(t); } }
export class CredentialImporter {
  constructor(private readonly store: Store) {}
  async apply(ctx: Context, request: unknown, plan: { create: string[] }): Promise<BindResult> {
    await this.store.save(ctx.projectId);
    return { bindings: {}, matched: [], stubbed: [], seeded: [], incomplete: [] };
  }
}
export class WorkflowImporter { constructor(private readonly store: Store) {} async apply(ctx: Context, plan: { ids: string[] }, bindings: Record<string, string>): Promise<{ outcomes: string[] }> { await this.store.save(ctx.projectId); return { outcomes: plan.ids }; } }
