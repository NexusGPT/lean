// the port a server listens on: a negative one is refused
export function listenPort(port: number): number {
  if (port < 0) throw new RangeError(`negative port ${port}`);
  return port;
}
