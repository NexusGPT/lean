// A router hands a node's items on per output: the ports say which outputs the node has, every main output but the
// last keeps its items that did not fail, and the last main output collects the failed ones
type Port = 'main' | 'tool' | 'memory' | 'parser' | 'model' | 'chain' | 'store' | 'agent' | 'retriever' | 'embedding' | 'splitter' | 'ranker';
interface Ports { of(node: string): Port[] }

export class Router {
  constructor(private ports: Ports) {}

  route(node: string, items: number[][]): number[][] {
    const mains = this.ports.of(node).filter((p) => p === 'main');
    const failed: number[] = [];
    for (let i = 0; i < mains.length - 1; i++) {
      const kept: number[] = [];
      for (const x of items[i] ?? []) {
        if (x <= 0) failed.push(x);
        else kept.push(x);
      }
      items[i] = kept;
    }
    items[mains.length - 1] = failed;
    return items;
  }
}
