// (lane m-hard-ask-shape-gaps, near case) world_reply_top
import axios from 'axios';
export async function use(id: string): Promise<number> {
  const res = await axios.get(`https://example.com/api/items/${id.length}`);
  if (!res.data) return 0;
  return id.length * 3 + 1;
}
