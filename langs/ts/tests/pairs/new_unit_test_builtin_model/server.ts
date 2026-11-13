import net from 'node:net';

// counter-case: node:net's server stays lean's model (a socket is the world)
export function listenOn(port: number): string {
  const server = net.createServer(() => {});
  server.listen(port);
  return net.isIP('127.0.0.1') === 4 ? 'v4' : 'other';
}
