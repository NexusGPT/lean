import { workflowsBlockedFromPublish } from './helper';
import { CredentialImporter, DataTableImporter, FolderImporter, TagImporter, WorkflowImporter } from './importer';
import type { Plan } from './types';
export class ImportOrchestrator {
  constructor(
    private readonly tagImporter: TagImporter,
    private readonly folderImporter: FolderImporter,
    private readonly credentialImporter: CredentialImporter,
    private readonly dataTableImporter: DataTableImporter,
    private readonly workflowImporter: WorkflowImporter,
  ) {}
  async apply(plan: Plan, seedWorkflowBindings?: Record<string, string>): Promise<{ outcomes: string[]; blocked: string[] }> {
    const { input, folderContext, credentialPlan, workflowPlan, folderPlan, dataTablePlan, tagPlan } = plan;
    const { context, credentialRequest } = input;
    await this.tagImporter.apply(context, tagPlan);
    await this.folderImporter.apply(folderContext, folderPlan);
    const credentialBindResult = await this.credentialImporter.apply(context, credentialRequest, credentialPlan);
    await this.dataTableImporter.apply(context, dataTablePlan);
    const blockedFromPublish = new Map<string, string>();
    for (const sourceWorkflowId of workflowsBlockedFromPublish(credentialRequest.requirements, new Set(credentialBindResult.incomplete))) {
      blockedFromPublish.set(sourceWorkflowId, 'incomplete-credential');
    }
    for (const sourceWorkflowId of workflowsBlockedFromPublish(credentialRequest.requirements, new Set(credentialBindResult.stubbed))) {
      blockedFromPublish.set(sourceWorkflowId, 'stub-credential');
    }
    const { outcomes } = await this.workflowImporter.apply(context, workflowPlan, { ...credentialBindResult.bindings, ...(seedWorkflowBindings ?? {}) });
    await this.folderImporter.applyUpdates(folderContext, folderPlan);
    return { outcomes, blocked: [...blockedFromPublish.entries()].map(([k, v]) => k + '=' + v) };
  }
}
