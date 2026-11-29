import axios from 'axios';

// a client of an outside directory: the request library parses the reply into `data`
export async function lookupSelf(): Promise<any> {
  const response = await axios.request({ url: new URL('/v3/roster/self', 'https://roster.example.test').toString(), method: 'GET', adapter: 'fetch' });
  if (typeof response.data === 'object' && !response.data.ok) {
    throw new Error(`roster refused: ${response.data.reason}`);
  }
  const inner = response.data?.payload;
  if (!response.data || typeof inner === 'undefined') {
    throw new Error('roster reply malformed');
  }
  return inner;
}
