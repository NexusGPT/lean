export function values(packet: {data?: Record<string, unknown>}) {
  const group = packet.data?.rows;
  return Array.isArray(group) ? group : [];
}
