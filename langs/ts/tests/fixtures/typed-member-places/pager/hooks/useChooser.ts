export interface Step { id: string; label: string }
export interface Plan { steps: Step[]; title: string }

const store: any = new Map();

export function useChooser(plan: Plan) {
  const chosenId = store.get(plan.title);
  const countsOf = store.counter(plan);
  return { chosenId, countsOf, busy: store.size > 3 };
}
