// A runner that restarts its server only when the program the settings name now is the one it started: a different
// program needs a fresh start, which the caller makes
interface Program { dir: string; name: string; path: string }
interface Settings { resolve(scope: string): Program }
interface Log { append(line: string): void }

export class Runner {
  started: Program | undefined;
  restarts = 0;

  constructor(private settings: Settings, private log: Log) {}

  restart(scope: string): boolean {
    const next = this.settings.resolve(scope);
    const where = `${next.dir}/${next.name}`;
    if (where !== this.started?.path) {
      return false;
    }
    this.log.append("restarting");
    this.restarts++;
    return true;
  }
}
