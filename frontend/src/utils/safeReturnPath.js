// Accept only root-relative routes; never interpret state as an external URL.
export function safeReturnPath(value) {
  if (typeof value !== 'string' || !value.startsWith('/') ||
      value.startsWith('//') || /[\\\u0000-\u0020\u007f]/.test(value)) return '/';
  try {
    const url = new URL(value, 'https://attica.invalid');
    if (url.origin !== 'https://attica.invalid' || url.pathname.startsWith('//')) return '/';
    const pathname = decodeURIComponent(url.pathname).replace(/\/+$/, '').toLowerCase();
    if (['/login', '/register', '/logout'].includes(pathname)) return '/';
    return url.pathname + url.search + url.hash;
  } catch {
    return '/';
  }
}
