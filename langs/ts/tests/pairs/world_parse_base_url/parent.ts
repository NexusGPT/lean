// (lane m-hard-ask-next-gates, red first) world_parse_base_url
import { Endpoint } from './endpoint';
export async function use(id: string): Promise<number> {
  const url = new URL(`/api/v1/users/${id.length}`, Endpoint.config().apiBaseUrl);
  return url.protocol.length * 2;
}
