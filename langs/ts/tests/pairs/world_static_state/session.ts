// The signed-in session the program's start-up installs: the class keeps its one instance and a start-up flag in static fields
export interface Owner { notify(count: number): void }
export class Session {
  private static instance: Session | null = null;
  private static started = false;
  token: string | null = null;
  owner: Owner | null = null;
  static start(token: string, owner: Owner): void { Session.instance = new Session(); Session.instance.token = token; Session.instance.owner = owner; Session.started = true; }
  static current(): Session {
    if (!Session.started || !Session.instance) throw new Error('the session is not started');
    return Session.instance;
  }
}
