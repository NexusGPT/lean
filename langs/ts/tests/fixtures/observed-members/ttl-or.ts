// observed-members fixture: a unit whose outcome holds a value a package made at load, beside members its inputs alone
// compute and one computed from that value (cap). This version: `ttl || 30`.
import { settingsSchema } from './schema';
export function settingsOf(ttl: number, label: string) {
  return { ttl: ttl || 30, label: label.trim(), cap: settingsSchema.maxSize * 2, schema: settingsSchema };
}
