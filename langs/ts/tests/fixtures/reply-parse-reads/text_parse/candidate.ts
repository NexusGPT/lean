import { fetchPrefs } from './remote';

export async function rankLevel(level: number): Promise<string> {
  const prefs = await fetchPrefs('https://prefs.example.test');
  if (!prefs) return 'none';
  if (level >= 4) return 'high';
  return 'low';
}
