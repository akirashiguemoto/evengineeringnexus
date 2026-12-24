// The one address for the site. The short domain and plain http are sent here.
const APEX = 'evengineeringnexus.com';
const WWW = `www.${APEX}`;

/** Returns the address to redirect to, or null to serve the request as it is. */
export function canonicalUrl(requestUrl) {
  const url = new URL(requestUrl);
  // Other hosts (workers.dev, localhost) are left alone.
  if (url.hostname !== APEX && url.hostname !== WWW) return null;
  if (url.hostname === WWW && url.protocol === 'https:') return null;
  url.protocol = 'https:';
  url.hostname = WWW;
  return url.href;
}
