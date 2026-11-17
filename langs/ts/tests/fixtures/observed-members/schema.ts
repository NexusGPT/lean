// observed-members fixture: a value a package made at load (as a validation schema is)
import { z } from 'observed-members-absent-pkg';
export const settingsSchema = z.object({ ttl: z.number() });
