// (lane m-hard-ask-shape-gaps, near case) world_reply_unread
import axios from 'axios';
export async function use(id: string): Promise<number> {
  await axios.post('https://example.com/api/log', { n: id.length });
  return id.length * 2;
}
