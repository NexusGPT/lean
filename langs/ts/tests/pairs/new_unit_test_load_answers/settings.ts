// (lane w9do) module constants a behavioural model answered at load: the process's environment, read as Node reads it
export const PORT = Number(process.env.ACME_PORT) || 3126;
export const HOST = process.env.ACME_HOST?.trim() || '127.0.0.1';
