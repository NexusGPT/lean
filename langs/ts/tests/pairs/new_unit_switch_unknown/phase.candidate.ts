export type Phase = "provisioning" | "cloning" | "ready" | "failed";

export function parsePhase(value: unknown): Phase | undefined {
  switch (value) {
    case "provisioning":
    case "cloning":
    case "ready":
    case "failed":
      return value;
    default:
      return undefined;
  }
}
