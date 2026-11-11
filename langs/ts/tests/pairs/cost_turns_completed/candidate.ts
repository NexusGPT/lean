// A label of a host. The candidate names the fallback text by a constant: the same condition, so the two sides never
// answer it differently (its split target is unreachable), while every draw completes the changed statement
const FALLBACK = "Host not defined";

export function label(host: string | undefined, port: number): string {
  if (!host || host === FALLBACK) {
    return "none";
  }
  return host.trim() + ":" + port;
}
