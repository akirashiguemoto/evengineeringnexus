import { XMLParser } from 'fast-xml-parser';

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decodeEntities(text = '') {
  return String(text).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
    if (code[0] !== '#') return NAMED[code.toLowerCase()] ?? match;
    const point = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point <= 0x10ffff ? String.fromCodePoint(point) : match;
  });
}

// Some issues carry a section name as their Substack subtitle; use the opening text for those.
const SECTION_LABELS = new Set(['battery / charging watch', 'what else mattered']);

function excerpt(html = '', max = 180) {
  for (const [, paragraph] of String(html).matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)) {
    const text = decodeEntities(paragraph.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
    if (text.length < 60) continue;
    if (text.length <= max) return text;
    return text.slice(0, text.lastIndexOf(' ', max)).replace(/[,;:.]$/, '') + '…';
  }
  return '';
}

function summaryOf(item) {
  const subtitle = decodeEntities(item.description).trim();
  if (subtitle && !SECTION_LABELS.has(subtitle.toLowerCase())) return subtitle;
  return excerpt(item['content:encoded']);
}

const httpsOnly = (url) => (typeof url === 'string' && url.startsWith('https://') ? url : null);

/** Turns the Substack RSS XML into issue records, newest first. */
export function parseFeed(xml) {
  const parser = new XMLParser({ ignoreAttributes: false, processEntities: true, parseTagValue: false });
  const items = [parser.parse(xml)?.rss?.channel?.item ?? []].flat();

  return items
    .map((item) => {
      const url = httpsOnly(item.link);
      const date = new Date(item.pubDate);
      if (!url || Number.isNaN(date.valueOf())) return null;
      return {
        slug: new URL(url).pathname.split('/').filter(Boolean).pop(),
        title: decodeEntities(item.title),
        summary: summaryOf(item),
        url,
        image: httpsOnly(item.enclosure?.['@_url']),
        date: date.toISOString(),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.date.localeCompare(a.date));
}
