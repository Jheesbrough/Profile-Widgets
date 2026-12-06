import fs from 'fs';

const THEME = {
  background: '#151515',
  title: '#ffffff',
  heading: '#e6e6e6',
  text: '#9f9f9f',
  rule: '#2a2a2a',
};

const FONT = "'Segoe UI', Ubuntu, Sans-Serif";

const escapeXml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const decodeEntities = (value) =>
  value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

const readTag = (xml, tag) => {
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
  if (!match) return null;
  const raw = match[1].trim();
  const cdata = raw.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/);
  return cdata ? cdata[1].trim() : decodeEntities(raw);
};

const readAllTags = (xml, tag) =>
  [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g'))].map((match) =>
    decodeEntities(match[1].trim()),
  );

export const parseFeed = (xml) =>
  [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g)].map(([, item]) => {
    const pubDate = readTag(item, 'pubDate');
    return {
      title: readTag(item, 'title') ?? 'Untitled',
      link: readTag(item, 'link'),
      description: (readTag(item, 'description') ?? '').replace(/<[^>]+>/g, '').trim(),
      date: pubDate ? new Date(pubDate) : null,
      categories: readAllTags(item, 'category'),
    };
  });

// SVG has no text wrapping, so wrap on an estimated average glyph width.
const wrap = (text, fontSize, maxWidth, maxLines) => {
  const maxChars = Math.floor(maxWidth / (fontSize * 0.55));
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= maxChars) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    const last = kept[maxLines - 1];
    kept[maxLines - 1] = `${last.length + 1 > maxChars ? last.slice(0, maxChars - 1) : last}…`;
    return kept;
  }
  return lines;
};

const formatDate = (date) =>
  date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    : null;

const layoutPosts = (posts, { title, width, titleLines = 2, descriptionLines }) => {
  const padding = 25;
  const textWidth = width - padding * 2;
  const parts = [];
  let y = 35;

  parts.push(`<text x="${padding}" y="${y}" class="title">${escapeXml(title)}</text>`);
  y += 12;

  posts.forEach((post, index) => {
    if (index > 0) {
      y += 4;
      parts.push(`<line x1="${padding}" y1="${y}" x2="${width - padding}" y2="${y}" class="rule"/>`);
    }
    y += 22;
    for (const line of wrap(post.title, 14, textWidth, titleLines)) {
      parts.push(`<text x="${padding}" y="${y}" class="post">${escapeXml(line)}</text>`);
      y += 19;
    }
    const meta = [formatDate(post.date), post.categories.join(', ')].filter(Boolean).join('  ·  ');
    if (meta) {
      parts.push(`<text x="${padding}" y="${y - 2}" class="meta">${escapeXml(wrap(meta, 11, textWidth, 1)[0])}</text>`);
      y += 17;
    }
    for (const line of wrap(post.description, 12, textWidth, descriptionLines)) {
      parts.push(`<text x="${padding}" y="${y}" class="desc">${escapeXml(line)}</text>`);
      y += 17;
    }
  });

  return { parts, contentHeight: y + 8 };
};

// With a fixed height (to line up with the cards beside it), show as many
// posts as fit, shortening summaries and then titles to one line before
// dropping a post.
const SQUEEZE = [
  { titleLines: 2, descriptionLines: 2 },
  { titleLines: 2, descriptionLines: 1 },
  { titleLines: 1, descriptionLines: 1 },
];

const fitPosts = (posts, options, height) => {
  for (let count = posts.length; count >= 1; count--) {
    for (const squeeze of SQUEEZE) {
      const layout = layoutPosts(posts.slice(0, count), { ...options, ...squeeze });
      if (layout.contentHeight <= height) return layout;
    }
  }
  return layoutPosts(posts.slice(0, 1), { ...options, ...SQUEEZE.at(-1) });
};

export const renderWritingCard = (posts, { title = 'Latest Writing', width = 450, height } = {}) => {
  const options = { title, width };
  const { parts, contentHeight } = height
    ? fitPosts(posts, options, height)
    : layoutPosts(posts, { ...options, descriptionLines: 2 });
  const cardHeight = height ? Math.max(height, contentHeight) : Math.max(contentHeight, 120);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${cardHeight}" viewBox="0 0 ${width} ${cardHeight}" role="img" aria-labelledby="title">
  <title id="title">${escapeXml(title)}</title>
  <style>
    .title { font: 600 18px ${FONT}; fill: ${THEME.title}; }
    .post { font: 600 14px ${FONT}; fill: ${THEME.heading}; }
    .meta { font: 400 11px ${FONT}; fill: ${THEME.text}; opacity: 0.8; }
    .desc { font: 400 12px ${FONT}; fill: ${THEME.text}; }
    .rule { stroke: ${THEME.rule}; stroke-width: 1; }
  </style>
  <rect x="0.5" y="0.5" rx="4.5" width="${width - 1}" height="${cardHeight - 1}" fill="${THEME.background}"/>
  ${parts.join('\n  ')}
</svg>
`;
};

export const generateWritingWidget = async (settings, outputPath) => {
  const response = await fetch(settings.feed, { headers: { 'User-Agent': 'profile-widgets' } });
  if (!response.ok) {
    throw new Error(`${settings.feed} returned ${response.status}`);
  }
  const posts = parseFeed(await response.text())
    .sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0))
    .slice(0, settings.count ?? 3);
  if (posts.length === 0) {
    throw new Error(`${settings.feed} has no posts`);
  }
  fs.writeFileSync(outputPath, renderWritingCard(posts, { title: settings.title, width: settings.width, height: settings.height }));
  console.log(`Writing widget saved to ${outputPath}`);
};
