// (lane w9g13, design/w9g13-null-body-status.md) a body read guarded by a no-body status: the two sides compare the
// status with 204 and with 205, both statuses the Fetch standard gives a null body, so `json()` rejects at either and the
// catch yields the status arm's own value: the unit is the same in every state
export async function readBody(url: string): Promise<unknown> {
  const response = await fetch(url);
  const body = response.status === 204 ? undefined : await response.json().catch(() => undefined);
  return body;
}
