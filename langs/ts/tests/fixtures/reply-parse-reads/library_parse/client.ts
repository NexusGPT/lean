import axios from 'axios';

// a client of an outside service through a request library: the library parses the reply text into `data`
export async function fetchPrefs(base: string): Promise<unknown> {
  const response = await axios.request({ url: new URL('/v2/prefs', base).toString(), method: 'GET', adapter: 'fetch' });
  if (typeof response.data === 'object' && !response.data.ok) {
    throw new Error(`service refused: ${response.data.reason}`);
  }
  const inner = response.data?.result;
  if (!response.data || typeof inner === 'undefined') {
    throw new Error('malformed prefs reply');
  }
  return inner;
}
