import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { track } from "@acme/analytics";
// Two renders from the same state get the same world: the clock, a hook of a faked package and a memo the first
// render made are the same on the second render (React 19 reuses the first render's memo in Strict Mode's second
// render). A render that draws a random number or counts in module state is impure, and stays refused.
const stampOf = (n: number) => ({ at: new Date().toISOString(), n });
export function MemoClock({ count }: { count: number }) {
  const item = useMemo(() => stampOf(count), [count]);
  return <p title={item.at}>{count >= 0 ? "some" : "none"}</p>;
}
export function Clocked({ count }: { count: number }) {
  return <p title={String(Date.now())}>{count >= 0 ? "some" : "none"}</p>;
}
const slugOf = () => Math.floor(Math.random() * 1000000).toString();
export function MemoSlug({ count }: { count: number }) {
  const slug = useMemo(() => slugOf(), []);
  return <a href={`/s/${slug}`}>{count >= 0 ? "some" : "none"}</a>;
}
export function MemoHanded({ items }: { items: { id: string; n: number }[] }) {
  const shown = useMemo(() => items.filter((x) => track(x) !== false), [items]);
  return <ul>{shown.map((x) => <li key={x.id}>{x.n}</li>)}</ul>;
}
export function Queried({ id }: { id: string }) {
  const q = useQuery({ queryKey: ["item", id], queryFn: () => fetch(`/items/${id}`) });
  const [open] = useState(false);
  return <p>{q.isLoading ? "loading" : String(q.data)} {open ? "open" : "closed"}</p>;
}
export function Rolled({ label }: { label: string }) {
  return <p>{label} {Math.random()}</p>;
}
const seen = new Map<string, number>();
export function Counted({ label }: { label: string }) {
  seen.set(label, (seen.get(label) ?? 0) + 1);
  return <p>{label} {seen.get(label)}</p>;
}
