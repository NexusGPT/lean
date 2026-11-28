import React from 'react';

export interface PagerProps<T> {
  items: Array<{ key: string; value: T }>;
  pageSize: number;
  renderItem: (entry: { key: string; value: T }, state: { isActive: boolean }) => React.ReactNode;
}

export function Pager<T>({ items, pageSize, renderItem }: PagerProps<T>) {
  return <div>{items.slice(0, pageSize).map((e, i) => <span key={e.key}>{renderItem(e, { isActive: i === 0 })}</span>)}</div>;
}
