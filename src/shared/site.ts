import { getDomain } from 'tldts';

/**
 * Notes are shared per site: meet.google.com and mail.google.com -> google.com.
 * Private suffixes count too, so a.github.io and b.github.io stay separate.
 */
export function siteKey(url: string | undefined): string {
  let host: string;
  try {
    host = new URL(url ?? '').hostname;
  } catch {
    return url ?? '';
  }
  return getDomain(host, { allowPrivateDomains: true }) ?? host;
}
