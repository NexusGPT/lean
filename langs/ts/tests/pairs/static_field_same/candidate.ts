export class Command {
  static description = 'Apply ' + 'the package.';
  static flags = { force: { char: 'f', default: false } };
  run(): number { return 1; }
}
