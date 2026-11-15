export class Command {
  static description = 'Apply the package, moving workflows to match.';
  static flags = { force: { char: 'f', default: false } };
  run(): number { return 1; }
}
