function env(_name: string): PropertyDecorator {
  return () => {};
}

export class Settings {
  @env('INTERVAL')
  interval: number = 3600;

  @env('ENABLED')
  enabled: boolean = true;
}
