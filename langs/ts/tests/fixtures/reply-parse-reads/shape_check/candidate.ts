import { loadGrid } from './store';

export async function gridMode(): Promise<string> {
  const grid = await loadGrid('https://grid.example.test');
  const many = grid.slots && Object.keys(grid.slots).length >= 0;
  return many ? 'tiled' : 'plain';
}
