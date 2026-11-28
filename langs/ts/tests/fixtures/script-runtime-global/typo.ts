export const probe = (tool: string): string => {
	if (Rumtime.which(tool)) {
		return `found ${tool}`;
	}
	return "none";
};
