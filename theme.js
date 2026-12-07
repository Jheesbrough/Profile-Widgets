// Shared look for every card: GitHub's dark palette (Primer), the same one
// TokenStats uses for its dark cards, so the widgets sit together on a profile.
export const THEME = {
  background: '#0d1117',
  border: '#30363d',
  text: '#e6edf3',
  muted: '#9198a1',
  track: '#262c36',
  other: '#6e7681',
};

export const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

export const PADDING = 20;

export const escapeXml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// The outer frame, the card title on the left and a small source label on the right.
export const renderFrame = ({ width, height, title, label }) =>
  [
    `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="8" fill="${THEME.background}" stroke="${THEME.border}"/>`,
    `<text x="${PADDING}" y="32" font-size="18" font-weight="700" fill="${THEME.text}">${escapeXml(title)}</text>`,
    label
      ? `<text x="${width - PADDING}" y="31" font-size="12" fill="${THEME.muted}" text-anchor="end">${escapeXml(label)}</text>`
      : null,
  ]
    .filter(Boolean)
    .join('\n  ');

export const openSvg = ({ width, height, title }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title" font-family="${escapeXml(FONT)}">
  <title id="title">${escapeXml(title)}</title>`;
