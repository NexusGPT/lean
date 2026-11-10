import { createConnection } from 'node:net';
export function send(to: string, body: string): void { createConnection(25, 'mail.example').end(`${to}\n${body}`); }
