import React from 'react';
import { useChooser, type Plan, type Step } from './hooks/useChooser.js';
import { Pager } from './Pager.js';

export const PlanView = ({ plan, width }: { plan: Plan; width: number }) => {
  const { chosenId, countsOf, busy } = useChooser(plan);
  const pageSize = Math.max(1, Math.floor(width / 4));
  const entries = plan.steps.map((s, i) => ({ key: `${s.id}-${i}`, value: s }));
  if (chosenId) {
    if (busy) return <p>busy</p>;
    if (chosenId === 'top') return <p>top</p>;
    return <p>confirm {chosenId}</p>;
  }
  return (
    <Pager
      items={entries}
      pageSize={pageSize}
      renderItem={(entry, { isActive }) => {
        const step: Step = entry.value;
        if (step.id === 'end') return <b>{isActive ? 'END' : 'end'}</b>;
        const counts = countsOf(step);
        return <i>{counts.added >= 0 ? `+${counts.added}` : 'same'}</i>;
      }}
    />
  );
};
