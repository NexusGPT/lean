export async function evaluate(key: string, read: (key: string) => Promise<string>) {
  let answer;
  try { answer = JSON.parse(await read(key)); } catch { return 0; }
  if (key.length && answer.account?.id === key) {
    return 12;
  }
  return 0;
}

export async function literalOnly(key: string, read: (key: string) => Promise<'{}'>) {
  let answer;
  try { answer = JSON.parse(await read(key)); } catch { return 0; }
  if (key.length && answer.account?.id === key) {
    return 12;
  }
  return 0;
}

export async function narrowedPeer(key: string, read: (key: string) => Promise<string>) {
  let answer;
  try { answer = JSON.parse(await read(key)); } catch { return 0; }
  if (key.length && answer.account?.id === key) {
    return 12;
  }
  return 0;
}
