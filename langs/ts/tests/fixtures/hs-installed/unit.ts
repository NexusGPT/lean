import { forEachChild, isLeaf, type Options, type TreeNode } from 'tree-kit';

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
