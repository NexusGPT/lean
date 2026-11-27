import { workflowsBlockedFromPublish, workflowsWithMissingNodeTypes } from './helper';
import { CredentialImporter, DataTableImporter, FolderImporter, TagImporter, VariableImporter, WorkflowImporter } from './importer';
import type { Outcome, Plan } from './types';
function withBlockedFromPublish(outcome: Outcome, blockedFromPublish: string | undefined): Outcome {
  if (outcome.status === 'skipped' || !blockedFromPublish) return outcome;
  return { ...outcome, blockedFromPublish };
}
export class ImportOrchestrator {
  constructor(
    private readonly tagImporter: TagImporter,
    private readonly folderImporter: FolderImporter,
    private readonly credentialImporter: CredentialImporter,
    private readonly dataTableImporter: DataTableImporter,
    private readonly workflowImporter: WorkflowImporter,
    private readonly variableImporter: VariableImporter,
  ) {}
  async apply(plan: Plan, seedWorkflowBindings?: Record<string, string>): Promise<{ outcomes: Outcome[]; variables: number }> {
    const { input, folderContext, credentialPlan, workflowPlan, folderPlan, dataTablePlan, variablePlan, tagPlan } = plan;
    const { context, credentialRequest } = input;
    await this.tagImporter.apply(context, tagPlan);
    await this.folderImporter.apply(folderContext, folderPlan);
    const credentialBindResult = await this.credentialImporter.apply(context, credentialRequest, credentialPlan);
    await this.dataTableImporter.apply(context, dataTablePlan);
    const blockedFromPublish = new Map<string, string>();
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
    return { outcomes: outcomes.map((outcome) => withBlockedFromPublish(outcome, blockedFromPublish.get(outcome.sourceWorkflowId))), variables };
  }
}
