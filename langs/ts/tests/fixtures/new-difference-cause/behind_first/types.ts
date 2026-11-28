import type { PackageRequirement } from '@scope/api-types';
export interface Consumer { kind: 'workflow' | 'credential' | 'folder'; id: string }
export interface BindResult { bindings: Record<string, string>; matched: string[]; stubbed: string[]; seeded: string[]; incomplete: string[] }
export interface Context { projectId: string; userId: string; folderId: string | null }
export interface Item { sourceWorkflowId: string; parentFolderId: string | null; moveToFolderId: string | null; name: string }
export interface Outcome { sourceWorkflowId: string; status: 'created' | 'updated' | 'skipped'; name: string; blockedFromPublish?: string }
export interface Plan {
  input: {
    context: Context;
    credentialRequest: { requirements?: PackageRequirement[]; matchingMode: 'id-only' | 'name-and-type' | 'type-only' };
    dataTableRequest: { packageDataTables: { id: string; name: string }[] };
  };
  folderContext: Context;
  credentialPlan: { candidates: { sourceId: string; targetId: string }[] };
  workflowPlan: { items: Item[] };
  folderPlan: { ids: string[] };
  tagPlan: { ids: string[]; dropped: { id: string; name: string }[] };
  missingNodeTypes: { type: string; usedBy: Consumer[] }[];
}
export interface TagImporter { apply(ctx: Context, plan: { ids: string[] }): Promise<void> }
export interface FolderImporter { apply(ctx: Context, plan: { ids: string[] }): Promise<void>; applyUpdates(ctx: Context, plan: { ids: string[] }): Promise<void> }
export interface CredentialImporter { apply(ctx: Context, request: unknown, plan: { candidates: unknown[] }): Promise<BindResult> }
export interface WorkflowImporter { apply(ctx: Context, plan: { items: Item[] }, bindings: Record<string, string>): Promise<{ outcomes: Outcome[] }> }
