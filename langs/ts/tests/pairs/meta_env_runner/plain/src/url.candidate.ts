export function apiBase(path: string): string {
  const host = import.meta.env.VITE_API_HOST || 'localhost';
  const scheme = import.meta.env.PROD ? 'https' : 'http';
  return `${scheme}://${host}/${path.replace(/^\//, '')}`;
}
