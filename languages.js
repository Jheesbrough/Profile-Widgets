import fs from 'fs';

const API_URL = 'https://api.github.com/graphql';

const QUERY = `
  query ($login: String!, $cursor: String) {
    user(login: $login) {
      repositories(first: 100, after: $cursor, ownerAffiliations: OWNER, isFork: false) {
        pageInfo { hasNextPage endCursor }
        nodes {
          name
          isPrivate
          languages(first: 100, orderBy: { field: SIZE, direction: DESC }) {
            totalCount
            edges { size node { name color } }
          }
        }
      }
    }
  }
`;

const THEME = {
  background: '#151515',
  title: '#ffffff',
  text: '#9f9f9f',
  other: '#6e7681',
};

const escapeXml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const graphql = async (token, variables) => {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-widgets',
    },
    body: JSON.stringify({ query: QUERY, variables }),
  });
  if (!response.ok) {
    throw new Error(`GitHub API returned ${response.status}: ${await response.text()}`);
  }
  const body = await response.json();
  if (body.errors) {
    throw new Error(`GitHub API error: ${JSON.stringify(body.errors)}`);
  }
  if (!body.data.user) {
    throw new Error(`GitHub user "${variables.login}" not found`);
  }
  return body.data.user.repositories;
};

const fetchRepositories = async (token, login) => {
  const repos = [];
  let cursor = null;
  do {
    const page = await graphql(token, { login, cursor });
    repos.push(...page.nodes);
    cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (cursor);
  return repos;
};

export const collectLanguages = async ({ token, username, includePrivate, exclude = [], excludeRepos = [] }) => {
  if (!token) {
    throw new Error('WIDGETS_GITHUB_TOKEN is not set; the languages widget needs a GitHub token.');
  }

  const repos = await fetchRepositories(token, username);

  if (includePrivate && !repos.some((repo) => repo.isPrivate)) {
    throw new Error(
      'includePrivate is on but the token can see no private repositories. ' +
        'Use a fine-grained token owned by the user with read access to all repositories ' +
        '(not the workflow GITHUB_TOKEN).',
    );
  }

  const excludedLanguages = new Set(exclude.map((name) => name.toLowerCase()));
  const excludedRepos = new Set(excludeRepos.map((name) => name.toLowerCase()));
  const totals = new Map();

  for (const repo of repos) {
    if (!includePrivate && repo.isPrivate) continue;
    if (excludedRepos.has(repo.name.toLowerCase())) continue;
    if (repo.languages.totalCount > repo.languages.edges.length) {
      throw new Error(`${repo.name} has more languages than one page holds`);
    }
    for (const { size, node } of repo.languages.edges) {
      if (excludedLanguages.has(node.name.toLowerCase())) continue;
      const entry = totals.get(node.name) ?? { name: node.name, color: node.color, size: 0 };
      entry.size += size;
      totals.set(node.name, entry);
    }
  }

  return [...totals.values()].sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));
};

export const renderLanguagesCard = (languages, { count = 8, title = 'Most Used Languages' } = {}) => {
  const total = languages.reduce((sum, lang) => sum + lang.size, 0);
  if (total === 0) {
    throw new Error('No language data to render');
  }

  const shown = languages.slice(0, count).map((lang) => ({ ...lang, color: lang.color ?? THEME.other }));
  const otherSize = total - shown.reduce((sum, lang) => sum + lang.size, 0);
  if (otherSize > 0) {
    shown.push({ name: 'Other', color: THEME.other, size: otherSize });
  }

  const width = 350;
  const padding = 25;
  const barWidth = width - padding * 2;
  const barY = 55;
  const rowsTop = 85;
  const rowHeight = 25;
  const columnX = [padding, padding + 165];
  const rows = Math.ceil(shown.length / 2);
  const height = rowsTop + (rows - 1) * rowHeight + 25;

  let offset = 0;
  const segments = shown
    .map((lang) => {
      const segmentWidth = (lang.size / total) * barWidth;
      const rect = `<rect x="${(padding + offset).toFixed(2)}" y="${barY}" width="${segmentWidth.toFixed(2)}" height="8" fill="${lang.color}"/>`;
      offset += segmentWidth;
      return rect;
    })
    .join('\n      ');

  const legend = shown
    .map((lang, index) => {
      const x = columnX[index % 2];
      const y = rowsTop + Math.floor(index / 2) * rowHeight;
      const percent = ((lang.size / total) * 100).toFixed(1);
      return [
        `<circle cx="${x + 5}" cy="${y - 4}" r="5" fill="${lang.color}"/>`,
        `<text x="${x + 16}" y="${y}" class="lang">${escapeXml(lang.name)} <tspan class="pct">${percent}%</tspan></text>`,
      ].join('\n    ');
    })
    .join('\n    ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title">
  <title id="title">${escapeXml(title)}</title>
  <style>
    .title { font: 600 18px 'Segoe UI', Ubuntu, Sans-Serif; fill: ${THEME.title}; }
    .lang { font: 400 11px 'Segoe UI', Ubuntu, Sans-Serif; fill: ${THEME.text}; }
    .pct { fill: ${THEME.text}; opacity: 0.8; }
  </style>
  <rect x="0.5" y="0.5" rx="4.5" width="${width - 1}" height="${height - 1}" fill="${THEME.background}"/>
  <text x="${padding}" y="35" class="title">${escapeXml(title)}</text>
  <clipPath id="bar">
    <rect x="${padding}" y="${barY}" width="${barWidth}" height="8" rx="4"/>
  </clipPath>
  <g clip-path="url(#bar)">
      ${segments}
  </g>
  <g>
    ${legend}
  </g>
</svg>
`;
};

export const generateLanguagesWidget = async (settings, outputPath) => {
  const languages = await collectLanguages({
    token: process.env.WIDGETS_GITHUB_TOKEN,
    username: settings.username,
    includePrivate: settings.includePrivate ?? false,
    exclude: settings.exclude,
    excludeRepos: settings.excludeRepos,
  });
  fs.writeFileSync(outputPath, renderLanguagesCard(languages, { count: settings.count, title: settings.title }));
  console.log(`Languages widget saved to ${outputPath}`);
};
