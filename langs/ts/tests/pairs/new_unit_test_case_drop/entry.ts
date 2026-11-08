// an unexported unit whose error names a count its module keeps: lean draws every call on a fresh load of the module
// (the count is 1), while a test imports the module once, so a case run after another sees a later count
let count = 0;

function parseEntry(text: string): unknown {
  count += 1;
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`entry ${count}: ${(e as Error).message}`);
  }
}

export function loadEntry(text: string): unknown {
  return parseEntry(text);
}
