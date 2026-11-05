// a script: it exports nothing; its top level reads the environment and makes a request through a function of its own.
// The package's setup file (test/setup.ts) registers a hook with the runner when the sandbox loads it, before this file
const base = process.env.REPORT_URL ?? 'https://reports.example.test';
const token = process.env.REPORT_TOKEN;
if (!token) {
  throw new Error('REPORT_TOKEN is required');
}

async function post(route: string, body: unknown): Promise<unknown> {
  const res = await fetch(`${base}${route}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`${route} answered ${res.status}`);
  }
  return res.status === 204 ? null : res.json();
}

const sent = await post('/runs', { ok: true });
console.log('sent', sent);
