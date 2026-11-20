// (lane m-hard-ask-next-gates, red first) world_parse_base_url: the endpoint module; start-up installs its config
export type Config = { apiBaseUrl: string };
export class Endpoint {
  private static instance: Config | null = null;
  static install(cfg: Config): void { Endpoint.instance = cfg; }
  static config(): Config {
    if (!Endpoint.instance) throw new Error('Endpoint not initialized');
    return Endpoint.instance;
  }
}
