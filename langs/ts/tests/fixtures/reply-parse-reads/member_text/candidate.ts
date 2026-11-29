import { loadLayout } from './store';

export async function paneMode(): Promise<string> {
  const layout = await loadLayout('https://layout.example.test');
  if (!layout) return 'absent';
  const hasPanes = layout.panes && Object.keys(layout.panes).length >= 0;
  return hasPanes ? 'split' : 'single';
}
