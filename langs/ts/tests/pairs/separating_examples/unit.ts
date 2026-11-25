export function items(payload: Record<string, unknown> | undefined) {
  return Array.isArray(payload?.items) ? payload.items : [];
}
