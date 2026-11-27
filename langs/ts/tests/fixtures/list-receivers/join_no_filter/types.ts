export interface Consumer { kind: 'workflow' | 'credential' | 'folder'; id: string }
export interface Requirement { id: string; name: string; type: string; usedBy: Consumer[] }
export interface BindResult { bindings: Record<string, string>; matched: string[]; stubbed: string[]; seeded: string[]; incomplete: string[] }
export interface Context { projectId: string; userId: string }
export interface Plan {
  input: { context: Context; credentialRequest: { requirements?: Requirement[] } };
  folderContext: Context;
  credentialPlan: { create: string[] };
  workflowPlan: { ids: string[] };
  folderPlan: { ids: string[] };
  dataTablePlan: { ids: string[] };
  tagPlan: { ids: string[] };
}
