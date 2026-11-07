// a unit that starts a server: it creates one with a request handler, waits for `listen` to call back, and answers from
// the bound server. lean's model of node:http answers createServer with a server whose listen calls its callback after the
// job, runs the handler at the call on the world's request and a response whose writes answer as Node's (writeHead
// answers the response, so `res.writeHead(204).end()` chains). The test restates the server as a stub of the call that
// made it, the handler run by createServer's stub and the listen callback by listen's
import http from 'node:http';

export async function startEcho(port: number, greeting: string): Promise<{ port: number; listening: boolean }> {
  const server = http.createServer((req, res) => {
    res.setHeader('X-Greeting', greeting);
    if (req.method === 'HEAD') {
      res.writeHead(204).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end(greeting);
  });
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', () => resolve()));
  const address = server.address();
  const bound = address && typeof address === 'object' ? address.port : 0;
  return { port: bound, listening: server.listening };
}
