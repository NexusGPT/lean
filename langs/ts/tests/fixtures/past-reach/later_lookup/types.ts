import type { PackageRequirement } from '@scope/api-types';
export interface Consumer { kind: 'workflow' | 'credential' | 'folder'; id: string }
export interface Requirement { id: string; name: string; type: string; usedBy: Consumer[] }
export interface BindResult { bindings: Record<string, string>; matched: string[]; stubbed: string[]; seeded: string[]; incomplete: string[] }
export interface Context { projectId: string; userId: string; folderId: string | null }
export interface Candidate { sourceId: string; targetId: string; targetName: string; name: string; targetType: string; ownerProjectId: string }
export interface Failure { kind: 'type_mismatch' | 'not_found'; sourceId: string; name: string; type: string; targetId: string }
export interface Item { sourceWorkflowId: string; parentFolderId: string | null; moveToFolderId: string | null; name: string }
export interface Issue { type: string; sourceIds: string[]; names: string[]; targetId: string }
export interface Outcome { sourceWorkflowId: string; status: 'created' | 'updated' | 'skipped'; name: string; blockedFromPublish?: string }
export interface Plan {
  input: {
    context: Context;
    credentialRequest: { requirements?: PackageRequirement[]; matchingMode: 'id-only' | 'name-and-type' | 'type-only'; missingMode: 'must-preexist' | 'create-stub' | 'create-with-values'; conflictPolicy: 'fail' | 'overwrite' | 'keep-existing' };
    dataTableRequest: { requirements?: Requirement[]; packageDataTables: { id: string; name: string }[] };
    variableRequest: { requirements?: Requirement[] };
    tagRequest: { requirements?: Requirement[] };
    subWorkflowRequirements: Requirement[];
  };
  folderContext: Context;
  credentialPlan: { candidates: Candidate[]; updates: Candidate[]; forbidden: Candidate[]; failures: Failure[] };
  workflowPlan: { items: Item[] };
  folderPlan: { ids: string[] };
  dataTablePlan: { ids: string[] };
  variablePlan: { matched: string[] };
  tagPlan: { ids: string[]; dropped: { id: string; name: string }[] };
  blockingIssues: Issue[];
  missingNodeTypes: { type: string; usedBy: Consumer[] }[];
}
