export interface Step { id: string; added: number }
export interface Plan { steps: Step[]; title: string }

const store: any = new Map();

export function useChooser(plan: Plan) {
  const chosenId = store.get(plan.title);
  return { chosenId, limit: plan.steps.length, busy: store.size > 3 };
}
