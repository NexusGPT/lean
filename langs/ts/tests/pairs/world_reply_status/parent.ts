// (lane m-hard-ask-shape-gaps, near case) world_reply_status
import axios from 'axios';
export async function use(id: string): Promise<number> {
  try { await axios.get(`https://example.com/api/items/${id.length}`); return 0; }
  catch (e: any) { return e?.response ? 2 : 1; }
}
