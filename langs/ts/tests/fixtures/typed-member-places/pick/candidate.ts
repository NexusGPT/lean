import { useChooser, type Plan, type Step } from './hooks/useChooser.js';

export function planView(plan: Plan, width: number) {
  const { chosenId, limit, busy } = useChooser(plan);
  const rows = Math.max(1, Math.min(limit, Math.floor(width / 4)));
  if (chosenId) {
    if (busy) return { kind: 'busy', rows };
    if (chosenId === 'top') return { kind: 'top', rows };
    return { kind: 'confirm', id: chosenId, rows };
  }
  return {
    kind: 'list',
    rows,
    items: plan.steps,
    render: (s: Step) => (s.added >= 0 ? `+${s.added}` : 'same'),
  };
}
