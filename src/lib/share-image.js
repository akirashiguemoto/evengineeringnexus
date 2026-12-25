/**
 * The picture for link previews of an issue. Substack's feed links a small resized copy
 * of the cover, with the full-size original's address encoded at the end.
 */
export function shareImage(cover) {
  if (!cover) return null;
  const start = cover.indexOf('https%3A');
  return start > 0 ? decodeURIComponent(cover.slice(start)) : cover;
}
