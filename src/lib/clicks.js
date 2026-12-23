export const CLICK_KINDS = ['subscribe', 'youtube', 'substack'];

export function clickKind(href) {
  let url;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.hostname === 'www.youtube.com') return 'youtube';
  if (url.hostname !== 'evengineeringnexus.substack.com') return null;
  return url.pathname === '/subscribe' ? 'subscribe' : 'substack';
}

/** Checks an incoming click report; returns null for anything unexpected. */
export function parseClick(body) {
  try {
    const { kind, page } = JSON.parse(body);
    if (!CLICK_KINDS.includes(kind) || !/^\/[a-z0-9\-/]{0,100}$/i.test(page)) return null;
    return { kind, page };
  } catch {
    return null;
  }
}
