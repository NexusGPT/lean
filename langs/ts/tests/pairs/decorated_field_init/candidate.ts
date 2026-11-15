function env(_name: string): PropertyDecorator {
  return () => {};
}

export class Settings {
  @env('INTERVAL')
  interval: number = 60;

  @env('ENABLED')
  enabled: boolean = true;
}
