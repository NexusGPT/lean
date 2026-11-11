import { forEachChild, isLeaf, type Options, type TreeNode, type TreeWalker } from 'tree-kit';

// the leaves under a node the package made, each named to the callback
export function collectLeaves(root: TreeNode, onLeaf: (name: string) => void): number {
  let count = 0;
  forEachChild(root, (child) => {
    if (isLeaf(child)) {
      onLeaf(child.name ?? child.kind);
      count++;
    }
  });
  return count;
}

// plain data the caller makes
export function labelOf(options: Options): string {
  if (options.depth > 3) return 'deep';
  return options.label ?? `depth ${options.depth}`;
}

// the package's class, handed in: at most three nodes walked
export function walkSome(Walker: typeof TreeWalker, root: TreeNode): string[] {
  const walker = new Walker(root);
  const names: string[] = [];
  for (let i = 0; i < 3; i++) {
    const node = walker.next();
    if (!node) break;
    names.push(node.kind);
  }
  return names;
}
