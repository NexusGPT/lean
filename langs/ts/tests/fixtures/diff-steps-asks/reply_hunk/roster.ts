import axios from 'axios';

// a client of an outside directory, held as one shared instance: the request library parses the reply into `data`
export class Roster {
  private static one: Roster | null = null;
  static get(): Roster {
    if (!Roster.one) Roster.one = new Roster();
    return Roster.one;
  }
  async lookup(): Promise<any> {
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
}
