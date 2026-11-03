// a settings schema on zod 4's top-level formats (Checkmate's Validation/settings.ts): z.email() is zod 4 API, and so is
// .loose() on an object schema (zod 3's passthrough): a member of a value zod 3's own code makes, so only the range rule
// (declaredAdmits) answers it, not the namespace's recorded members (w9bd withRecorded; design/w9bu-merge.md)
import { z } from "zod";

export const settingsSchema = z.object({
	systemEmailAddress: z.email().optional(),
	systemEmailPort: z.number().int().optional(),
}).loose();

export type SettingsFormData = z.infer<typeof settingsSchema>;

export function portOrDefault(port: number | undefined, secure: boolean): number {
	if (port !== undefined && port > 0) return port;
	return secure ? 465 : 587;
}
