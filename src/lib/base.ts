/** Prefix an absolute site path with the deploy base (GitHub Pages serves under /<repo>/). */
export function url(path: string): string {
  const base = (import.meta.env.BASE_URL ?? '/').replace(/\/$/, '');
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  return base + path;
}
