// lane w9dt (design/w9dt-stall-bound.md): a change behind a chain of guards the input search climbs one kept input at a time:
// each guard compares a field of the entry the store holds with the same field of what the package wants (a world answer
// and a draw, apart until a meet)
export interface Entry { id: string; owner: string; project: string; parent: string; name: string; region: string; zone: string; kind: string; format: string; scope: string; channel: string; locale: string; origin: string; branch: string; stage: string; tier: string; team: string; group: string; plan: string; quota: string; source: string; target: string; route: string; label: string; owner2: string; home: string; space: string; cluster: string; node: string; pool: string; shard: string; lane: string; slot: string; size: number }
export interface Want { id: string; owner: string; project: string; parent: string; name: string; region: string; zone: string; kind: string; format: string; scope: string; channel: string; locale: string; origin: string; branch: string; stage: string; tier: string; team: string; group: string; plan: string; quota: string; source: string; target: string; route: string; label: string; owner2: string; home: string; space: string; cluster: string; node: string; pool: string; shard: string; lane: string; slot: string }
export interface Store { get(id: string): Entry }
// a want with no id, or the first field where the stored entry differs from what the package wants; the same entry gives its size
export const route = (store: Store, w: Want) => {
  if (!w.id) return 'missing';
  const e = store.get(w.id);
  if (e.owner !== w.owner) return 'owner';
  if (e.project !== w.project) return 'project';
  if (e.parent !== w.parent) return 'parent';
  if (e.name !== w.name) return 'name';
  if (e.region !== w.region) return 'region';
  if (e.zone !== w.zone) return 'zone';
  if (e.kind !== w.kind) return 'kind';
  if (e.format !== w.format) return 'format';
  if (e.scope !== w.scope) return 'scope';
  if (e.channel !== w.channel) return 'channel';
  if (e.locale !== w.locale) return 'locale';
  if (e.origin !== w.origin) return 'origin';
  if (e.branch !== w.branch) return 'branch';
  if (e.stage !== w.stage) return 'stage';
  if (e.tier !== w.tier) return 'tier';
  if (e.team !== w.team) return 'team';
  if (e.group !== w.group) return 'group';
  if (e.plan !== w.plan) return 'plan';
  if (e.quota !== w.quota) return 'quota';
  if (e.source !== w.source) return 'source';
  if (e.target !== w.target) return 'target';
  if (e.route !== w.route) return 'route';
  if (e.label !== w.label) return 'label';
  if (e.owner2 !== w.owner2) return 'owner2';
  if (e.home !== w.home) return 'home';
  if (e.space !== w.space) return 'space';
  if (e.cluster !== w.cluster) return 'cluster';
  if (e.node !== w.node) return 'node';
  if (e.pool !== w.pool) return 'pool';
  if (e.shard !== w.shard) return 'shard';
  if (e.lane !== w.lane) return 'lane';
  if (e.slot !== w.slot) return 'slot';
  return e.size + 3;
};
// the same past the id
export const routeSize = (store: Store, w: Want) => {
  const e = store.get(w.id);
  if (e.owner !== w.owner) return 'owner';
  if (e.project !== w.project) return 'project';
  if (e.parent !== w.parent) return 'parent';
  if (e.name !== w.name) return 'name';
  if (e.region !== w.region) return 'region';
  if (e.zone !== w.zone) return 'zone';
  if (e.kind !== w.kind) return 'kind';
  if (e.format !== w.format) return 'format';
  if (e.scope !== w.scope) return 'scope';
  if (e.channel !== w.channel) return 'channel';
  if (e.locale !== w.locale) return 'locale';
  if (e.origin !== w.origin) return 'origin';
  if (e.branch !== w.branch) return 'branch';
  if (e.stage !== w.stage) return 'stage';
  if (e.tier !== w.tier) return 'tier';
  if (e.team !== w.team) return 'team';
  if (e.group !== w.group) return 'group';
  if (e.plan !== w.plan) return 'plan';
  if (e.quota !== w.quota) return 'quota';
  if (e.source !== w.source) return 'source';
  if (e.target !== w.target) return 'target';
  if (e.route !== w.route) return 'route';
  if (e.label !== w.label) return 'label';
  if (e.owner2 !== w.owner2) return 'owner2';
  if (e.home !== w.home) return 'home';
  if (e.space !== w.space) return 'space';
  if (e.cluster !== w.cluster) return 'cluster';
  if (e.node !== w.node) return 'node';
  if (e.pool !== w.pool) return 'pool';
  if (e.shard !== w.shard) return 'shard';
  if (e.lane !== w.lane) return 'lane';
  if (e.slot !== w.slot) return 'slot';
  return e.size + 3;
};
