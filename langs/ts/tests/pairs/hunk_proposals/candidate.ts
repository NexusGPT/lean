// lane w9dk (design/w9dk-hunk-proposals.md): a hunk whose two sides agree on every drawn value, and differ on a value its text names
export type ProbeKind = 'http' | 'ping' | 'port';
export interface Probe { name: string; kind?: ProbeKind; url?: string; port?: number; retries?: number; interval: number }
export interface ProbeFormOptions { data?: Probe | null; defaultKind?: ProbeKind }
const DEFAULT_PORT = 80;
const DEFAULT_RETRIES = 3;
// the form defaults of a probe: a port probe takes its port from the probe it edits, or the default port; every kind its name
export const probeDefaults = ({ data = null, defaultKind = 'http' }: ProbeFormOptions = {}) => {
  const kind = data?.kind || defaultKind;
  const base = { name: data?.name || '', interval: data?.interval || 60000 };
  switch (kind) {
    case 'port':
      return { ...base, kind: 'port', url: data?.url || '', port: data?.port ?? DEFAULT_PORT };
    default:
      return { ...base, kind, label: kind + ' probe' };
  }
};
// the port fields of a probe: a port probe's own port, or the default port; any other kind none
export const portFields = ({ data = null, defaultKind = 'http' }: ProbeFormOptions = {}) => {
  const kind = data?.kind || defaultKind;
  if (kind !== 'port') return { kind };
  return { kind, url: data?.url || '', port: data?.port ?? DEFAULT_PORT, retries: DEFAULT_RETRIES };
};
