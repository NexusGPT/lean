import { getWorkflowConsumerIds } from './consumers';
import { workflowsBlockedFromPublish, workflowsWithMissingNodeTypes } from './helper';
import { CredentialImporter, DataTableImporter, FolderImporter, TagImporter, VariableImporter, WorkflowImporter } from './importer';
import type { Plan } from './types';
export class ImportOrchestrator {
  constructor(
    private readonly tagImporter: TagImporter,
    private readonly folderImporter: FolderImporter,
    private readonly credentialImporter: CredentialImporter,
    private readonly dataTableImporter: DataTableImporter,
    private readonly workflowImporter: WorkflowImporter,
    private readonly variableImporter: VariableImporter,
  ) {}
  async apply(plan: Plan, seedWorkflowBindings?: Record<string, string>): Promise<{ outcomes: string[]; blocked: string[]; variables: number }> { // owned: the plan's own consumers, counted
    const { input, folderContext, credentialPlan, workflowPlan, folderPlan, dataTablePlan, variablePlan, tagPlan } = plan;
    const { context, credentialRequest } = input;
    await this.tagImporter.apply(context, tagPlan);
    await this.folderImporter.apply(folderContext, folderPlan);
    const credentialBindResult = await this.credentialImporter.apply(context, credentialRequest, credentialPlan);
    await this.dataTableImporter.apply(context, dataTablePlan);
    const blockedFromPublish = new Map<string, string>();
    const owned = getWorkflowConsumerIds(plan.owner).length;
    for (const sourceWorkflowId of workflowsBlockedFromPublish(
      credentialRequest.requirements,
      new Set(credentialBindResult.incomplete),
    )) {
      blockedFromPublish.set(sourceWorkflowId, 'incomplete-credential');
    }
    for (const sourceWorkflowId of workflowsBlockedFromPublish(
      credentialRequest.requirements,
      new Set(credentialBindResult.stubbed),
    )) {
      blockedFromPublish.set(sourceWorkflowId, 'stub-credential');
    }
    for (const sourceWorkflowId of workflowsWithMissingNodeTypes(plan.missingNodeTypes)) {
      blockedFromPublish.set(sourceWorkflowId, 'missing-node-type');
    }
    const { outcomes } = await this.workflowImporter.apply(context, workflowPlan, { ...credentialBindResult.bindings, ...(seedWorkflowBindings ?? {}) });
    const variables = await this.variableImporter.apply(context, variablePlan);
    await this.folderImporter.applyUpdates(folderContext, folderPlan);
    return { outcomes, blocked: [...blockedFromPublish.entries()].map(([k, v]) => k + '=' + v), variables: variables + owned };
  }
}
