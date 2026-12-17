/**
 * Prefix public `/assets/...` paths with Vite's BASE_URL so images load cleanly
 * both at root (`http://localhost:3000/`) and under GitHub Pages (`/ocgb-website/`).
 */
export function assetUrl(path: string): string {
  if (!path) return path;
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('data:') ||
    path.startsWith('blob:')
  ) {
    return path;
  }
  const base = import.meta.env.BASE_URL || '/';
  if (path.startsWith('/assets/')) {
    return `${base}${path.slice(1)}`;
  }
  return path;
}
