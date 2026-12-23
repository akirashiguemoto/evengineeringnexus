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

const plain = (html) => decodeEntities(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

/** The numbered story headings ("1. ...") that some issues use. */
function storiesOf(html = '') {
  return [...String(html).matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)]
    .map(([, heading]) => plain(heading))
    .filter((heading) => /^\d+\.\s/.test(heading))
    .map((heading) => heading.replace(/^\d+\.\s+/, ''));
}

// Recurring section names say nothing about what an issue covers.
const GENERIC_HEADING = /^(top story|battery \/ charging watch|battery and industry watch|powertrain technology watch|signal vs noise|what to watch next|watch next week|one number to watch|source worth saving|video watch|what else mattered|big picture)$/i;

/** Headings and body text, used only to pick topics. Source links and videos are left out. */
function textForTopics(html = '') {
  const content = String(html).split(/<h[1-4][^>]*>\s*(?:Source Worth Saving|Video Watch)/)[0];
  const headings = [...content.matchAll(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/g)]
    .map(([, heading]) => plain(heading))
    .filter((heading) => !GENERIC_HEADING.test(heading));
  const body = plain(content.replace(/<h[1-4][^>]*>[\s\S]*?<\/h[1-4]>/g, ' ').replace(/<p><em>Source:[\s\S]*?<\/p>/g, ' '));
  return { headings, body };
}

/** The figure, first two sentences and source from the "One Number to Watch" section. */
function numberOf(html = '') {
  const section = String(html).split(/One Number to Watch\s*<\/h[1-4]>/)[1]?.split(/<h[1-4]/)[0];
  if (!section) return null;
  const value = section.match(/^\s*<p>\s*<strong>([\s\S]*?)<\/strong>\s*<\/p>/);
  if (!value) return null;
  const text = section.slice(value[0].length).match(/<p>([\s\S]*?)<\/p>/);
  const source = section.match(/Source:\s*<a href="(https:[^"]+)"[^>]*>([\s\S]*?)<\/a>/);
  if (!text || !source) return null;
  const sentences = plain(text[1]).split(/(?<=[.!?])\s+(?=[A-Z])/);
  return {
    value: plain(value[1]),
    text: sentences.slice(0, 2).join(' '),
    source: { name: plain(source[2]), url: decodeEntities(source[1]) },
  };
}

/** Turns the Substack RSS XML into issue records, newest first. */
export function parseFeed(xml) {
  const parser = new XMLParser({ ignoreAttributes: false, processEntities: true, parseTagValue: false });
  const channel = parser.parse(xml)?.rss?.channel;
  const items = [channel?.item ?? []].flat();
  // Substack repeats the publication logo as the "cover" of issues that have none.
  const fileName = (url) => decodeURIComponent(url ?? '').split('/').pop();
  const logo = fileName(channel?.image?.url);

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
        image:
          logo && fileName(item.enclosure?.['@_url']) === logo ? null : httpsOnly(item.enclosure?.['@_url']),
        date: date.toISOString(),
        stories: storiesOf(item['content:encoded']),
        number: numberOf(item['content:encoded']),
        ...textForTopics(item['content:encoded']),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Turns a YouTube channel feed into video records. */
export function parseVideoFeed(xml) {
  const parser = new XMLParser({ ignoreAttributes: false, processEntities: true, parseTagValue: false });
  return [parser.parse(xml)?.feed?.entry ?? []]
    .flat()
    .map((entry) => {
      const id = entry['yt:videoId'];
      const date = new Date(entry.published);
      if (!/^[\w-]{11}$/.test(id) || Number.isNaN(date.valueOf())) return null;
      return { id, title: decodeEntities(entry.title), date: date.toISOString() };
    })
    .filter(Boolean);
}
