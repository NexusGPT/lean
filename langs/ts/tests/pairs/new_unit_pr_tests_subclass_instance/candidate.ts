import { Command } from 'cli-kit';

export class Greet extends Command {
  async run(): Promise<string> {
    const { args } = await this.parse();
    const name = String(args.name);
    return `hello ${name}`;
  }
}
