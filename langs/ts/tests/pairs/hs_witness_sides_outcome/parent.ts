// the port a server listens on: a negative one is taken for the default
export function listenPort(port: number): number {
  if (port < 0) return 0;
  return port;
}
