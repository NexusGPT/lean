// (lane hs-cov-newcode) a member whose request goes through the class's own helper: the URL the platform parses is
// built from the receiver's state there (`${this.baseUrl}${path}`), not in the member's own body
export class StatusClient {
  constructor(readonly baseUrl: string) {}

  async settingsStatus(): Promise<number> {
    const res = await this.send('/rest/settings');
    return res.status;
  }

  private async send(path: string): Promise<Response> {
    return await fetch(`${this.baseUrl}${path}`, { headers: { accept: 'application/json' } });
  }
}
