/**
 * Prefix an internal path with the site's base path, e.g. "/blog/" -> "/jace-website/blog/".
 * Use it for every internal link: Astro does not add the base for you.
 */
export function withBase(path: string, base: string = import.meta.env.BASE_URL): string {
  const prefix = base.endsWith('/') ? base.slice(0, -1) : base;
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${prefix}${suffix}`;
}
