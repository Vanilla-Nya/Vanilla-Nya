import fs from 'node:fs';
import path from 'node:path';

const USERNAME = 'Vanilla-Nya';
const ROOT = path.resolve(import.meta.dirname, '..');
const ASSETS_DIR = path.join(ROOT, 'assets');
const README_PATH = path.join(ROOT, 'README.md');
const OUTFIT_FONT_PATH = path.join(ASSETS_DIR, 'fonts', 'Outfit.woff2');
const OUTFIT_B64 = fs.existsSync(OUTFIT_FONT_PATH)
  ? fs.readFileSync(OUTFIT_FONT_PATH).toString('base64')
  : '';
const OUTFIT_STYLE = OUTFIT_B64
  ? `@font-face { font-family: 'Outfit'; font-style: normal; font-weight: 100 900; src: url('data:font/woff2;base64,${OUTFIT_B64}') format('woff2'); } text { font-family: 'Outfit', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif; }`
  : `text { font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif; }`;
const FONT_FAMILY = "'Outfit', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif";

// MAPOTECH REV Mode Palette
const REV = {
  bg: '#F0F5FA',
  card: '#FFFFFF',
  border: '#E2C4F9',
  primary: '#B577F2',
  secondary: '#FFB5E8',
  heading: '#5E1B8C',
  body: '#7E4A9E',
  levels: ['#F0F5FA', '#E9D2FC', '#D29EF8', '#B577F2', '#5E1B8C'],
  langColors: ['#5E1B8C', '#B577F2', '#FFB5E8', '#8F5CD9', '#E2C4F9'],
};

async function fetchJson(url) {
  const headers = { 'User-Agent': 'Vanilla-Nya-Profile-Updater' };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Vanilla-Nya-Profile-Updater' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function fetchContributions() {
  const currentYear = new Date().getUTCFullYear();
  const prevYear = currentYear - 1;

  const [lastYearHtml, curYearHtml, prevYearHtml] = await Promise.all([
    fetchText(`https://github.com/users/${USERNAME}/contributions`),
    fetchText(
      `https://github.com/users/${USERNAME}/contributions?from=${currentYear}-01-01&to=${currentYear}-12-31`
    ),
    fetchText(
      `https://github.com/users/${USERNAME}/contributions?from=${prevYear}-01-01&to=${prevYear}-12-31`
    ),
  ]);

  const parseYearCount = (html) => {
    const m = html.match(/(\d[\d,]*)\s+contributions?\s+in\s+\d{4}/i);
    return m ? Number(m[1].replace(/,/g, '')) : 0;
  };

  const totalContributions =
    parseYearCount(curYearHtml) + parseYearCount(prevYearHtml);

  // Parse trailing ~53-week contribution cells
  const cellRegex =
    /<td[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="(\d)"[^>]*>/g;
  const cells = [];
  let match;
  while ((match = cellRegex.exec(lastYearHtml)) !== null) {
    cells.push({
      date: match[1],
      level: Number(match[2]),
    });
  }

  // Fallback attribute order (data-level before data-date)
  if (cells.length === 0) {
    const altRegex =
      /<td[^>]*data-level="(\d)"[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*>/g;
    while ((match = altRegex.exec(lastYearHtml)) !== null) {
      cells.push({
        date: match[2],
        level: Number(match[1]),
      });
    }
  }

  cells.sort((a, b) => a.date.localeCompare(b.date));

  return { totalContributions, cells };
}

function buildActivitySvg({ stats, languages }) {
  const width = 860;
  const height = 198;

  // Stat columns
  const cols = [
    { label: 'Contributions', value: stats.contributions.toLocaleString('en-US'), x: 38 },
    { label: 'Stars', value: stats.stars.toLocaleString('en-US'), x: 246 },
    { label: 'Followers', value: stats.followers.toLocaleString('en-US'), x: 456 },
    { label: 'Projects', value: stats.projects.toLocaleString('en-US'), x: 666 },
  ];

  const statsSvg = cols
    .map(
      (c) => `
    <text x="${c.x}" y="58" font-family="${FONT_FAMILY}" font-size="30" font-weight="800" fill="${REV.heading}">${escapeXml(c.value)}</text>
    <text x="${c.x}" y="82" font-family="${FONT_FAMILY}" font-size="13" font-weight="600" fill="${REV.body}">${escapeXml(c.label)}</text>`
    )
    .join('');

  // Segmented language bar (width 784)
  const barX = 38;
  const barY = 142;
  const barW = 784;
  const barH = 9;

  let curX = barX;
  const segmentsSvg = languages
    .map((lang, idx) => {
      const w =
        idx === languages.length - 1
          ? barX + barW - curX
          : Math.max(4, Math.round((lang.pct / 100) * barW));
      const rect = `<rect x="${curX}" y="${barY}" width="${w}" height="${barH}" fill="${lang.color}"/>`;
      curX += w;
      return rect;
    })
    .join('\n      ');

  // Language legend items (evenly spaced across 784px)
  const stepX = Math.floor(barW / Math.max(1, languages.length));
  const legendSvg = languages
    .map((lang, idx) => {
      const lx = barX + idx * stepX;
      return `
    <circle cx="${lx + 5}" cy="173" r="4.5" fill="${lang.color}"/>
    <text x="${lx + 16}" y="177" font-family="${FONT_FAMILY}" font-size="12" font-weight="600" fill="${REV.body}">${escapeXml(lang.name)} ${lang.pct.toFixed(1)}%</text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none">
  <style>${OUTFIT_STYLE}</style>
  <defs>
    <clipPath id="langBarClip">
      <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="4.5"/>
    </clipPath>
  </defs>

  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16" fill="${REV.card}" stroke="${REV.border}" stroke-width="1.5"/>

  <!-- Stat Dividers -->
  <line x1="216" y1="28" x2="216" y2="86" stroke="${REV.border}" stroke-width="1.2"/>
  <line x1="426" y1="28" x2="426" y2="86" stroke="${REV.border}" stroke-width="1.2"/>
  <line x1="636" y1="28" x2="636" y2="86" stroke="${REV.border}" stroke-width="1.2"/>

  <!-- Stats -->
  ${statsSvg}

  <!-- Horizontal Divider -->
  <line x1="38" y1="108" x2="822" y2="108" stroke="${REV.border}" stroke-width="1.2"/>

  <!-- Languages Header & Bar -->
  <text x="38" y="131" font-family="${FONT_FAMILY}" font-size="13" font-weight="700" fill="${REV.heading}">Languages</text>

  <g clip-path="url(#langBarClip)">
      ${segmentsSvg}
  </g>

  <!-- Language Legend -->
  ${legendSvg}
</svg>
`;
}

function buildPacmanSvg(cells) {
  const width = 860;
  const height = 166;
  const rows = 7;

  // Map dates into (col, row) starting Sunday=0 of the first week
  const firstDate = new Date(`${cells[0].date}T00:00:00Z`);
  const startSunday = new Date(firstDate);
  startSunday.setUTCDate(firstDate.getUTCDate() - firstDate.getUTCDay());

  const grid = new Map();
  let maxCol = 0;
  for (const c of cells) {
    const d = new Date(`${c.date}T00:00:00Z`);
    const diffDays = Math.round((d - startSunday) / 86400000);
    const col = Math.floor(diffDays / 7);
    const row = diffDays % 7;
    maxCol = Math.max(maxCol, col);
    grid.set(`${col},${row}`, { col, row, level: c.level, date: c.date });
  }
  const cols = maxCol + 1;

  const cellSize = 11;
  const gap = 4;
  const pitch = cellSize + gap;
  const gridW = cols * pitch - gap;
  const x0 = Math.round((width - gridW) / 2);
  const y0 = 22;

  // Build greedy Manhattan path visiting every active cell (level > 0)
  const activeCells = [...grid.values()].filter((c) => c.level > 0);
  const remaining = new Set(activeCells.map((c) => `${c.col},${c.row}`));
  const pathPoints = [];

  let cur = { col: 0, row: 3 };
  pathPoints.push({ ...cur });

  const pushManhattan = (targetCol, targetRow) => {
    // Move horizontally first, then vertically (or vice versa to vary nicely)
    while (cur.col !== targetCol) {
      cur.col += targetCol > cur.col ? 1 : -1;
      pathPoints.push({ ...cur });
    }
    while (cur.row !== targetRow) {
      cur.row += targetRow > cur.row ? 1 : -1;
      pathPoints.push({ ...cur });
    }
  };

  while (remaining.size > 0) {
    let bestKey = null;
    let bestDist = Infinity;
    let bestCell = null;
    for (const key of remaining) {
      const cell = grid.get(key);
      const dist =
        Math.abs(cell.col - cur.col) + Math.abs(cell.row - cur.row);
      if (dist < bestDist) {
        bestDist = dist;
        bestKey = key;
        bestCell = cell;
      }
    }
    remaining.delete(bestKey);
    pushManhattan(bestCell.col, bestCell.row);
  }

  // Exit off right edge cleanly
  pushManhattan(cols - 1, 3);
  pathPoints.push({ col: cols + 1, row: 3 });

  const totalSteps = Math.max(1, pathPoints.length - 1);
  const durationSec = Math.max(16, Math.min(28, +(totalSteps * 0.095).toFixed(1)));

  // Record first visit step index for each active cell
  const eatStep = new Map();
  pathPoints.forEach((pt, idx) => {
    const key = `${pt.col},${pt.row}`;
    if (grid.has(key) && grid.get(key).level > 0 && !eatStep.has(key)) {
      eatStep.set(key, idx);
    }
  });

  // Compress path into corner waypoints for smooth linear CSS animation
  const waypoints = [];
  for (let i = 0; i < pathPoints.length; i++) {
    const prev = pathPoints[i - 1];
    const curr = pathPoints[i];
    const next = pathPoints[i + 1];
    if (!prev || !next) {
      waypoints.push({ ...curr, step: i });
      continue;
    }
    const dx1 = curr.col - prev.col;
    const dy1 = curr.row - prev.row;
    const dx2 = next.col - curr.col;
    const dy2 = next.row - curr.row;
    if (dx1 !== dx2 || dy1 !== dy2) {
      waypoints.push({ ...curr, step: i });
    }
  }

  const px = (col) => +(x0 + col * pitch + cellSize / 2).toFixed(1);
  const py = (row) => +(y0 + row * pitch + cellSize / 2).toFixed(1);

  // Movement keyframes (hold slightly at end before reset)
  const moveFrames = waypoints
    .map((w) => {
      const pct = ((w.step / totalSteps) * 95).toFixed(2);
      return `${pct}% { transform: translate(${px(w.col)}px, ${py(w.row)}px); }`;
    })
    .join('\n      ');

  // Facing rotation keyframes per segment
  const rotFrames = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const dx = b.col - a.col;
    const dy = b.row - a.row;
    let deg = 0;
    if (dx > 0) deg = 0;
    else if (dx < 0) deg = 180;
    else if (dy > 0) deg = 90;
    else if (dy < 0) deg = -90;
    const pct = ((a.step / totalSteps) * 95).toFixed(2);
    rotFrames.push(`${pct}% { transform: rotate(${deg}deg); }`);
  }

  // Per-cell eat animations (only for active cells!)
  const eatStyles = [];
  const baseRects = [];
  const activeRects = [];

  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const x = x0 + c * pitch;
      const y = y0 + r * pitch;
      const cell = grid.get(`${c},${r}`);
      if (!cell) continue;

      // Empty / eaten base square
      baseRects.push(
        `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3" fill="${REV.levels[0]}" stroke="${REV.border}" stroke-width="0.6"/>`
      );

      if (cell.level > 0) {
        const key = `${c},${r}`;
        const step = eatStep.get(key) ?? 0;
        const eatPct = Math.max(0.5, (step / totalSteps) * 95);
        const beforePct = Math.max(0, eatPct - 0.3).toFixed(2);
        const atPct = eatPct.toFixed(2);
        const cls = `c_${c}_${r}`;
        eatStyles.push(
          `@keyframes k_${cls} { 0%, ${beforePct}% { opacity: 1; } ${atPct}%, 96.5% { opacity: 0; } 99.5%, 100% { opacity: 1; } }`
        );
        eatStyles.push(
          `.${cls} { animation: k_${cls} ${durationSec}s linear infinite; }`
        );
        activeRects.push(
          `<rect class="${cls}" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3" fill="${REV.levels[cell.level]}"/>`
        );
      }
    }
  }

  const legendColors = REV.levels;
  const legendBoxes = legendColors
    .map(
      (col, idx) =>
        `<rect x="${746 + idx * 14}" y="138" width="10" height="10" rx="2.5" fill="${col}" stroke="${REV.border}" stroke-width="0.6"/>`
    )
    .join('\n    ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none">
  <defs>
    <clipPath id="gridClip">
      <rect x="14" y="10" width="${width - 28}" height="122" rx="10"/>
    </clipPath>
  </defs>

  <style>
    ${OUTFIT_STYLE}
    @keyframes pacMove {
      ${moveFrames}
      96%, 100% { transform: translate(${px(cols + 1)}px, ${py(3)}px); }
    }
    @keyframes pacRot {
      ${rotFrames.join('\n      ')}
      100% { transform: rotate(0deg); }
    }
    @keyframes jawTop {
      0% { transform: rotate(-6deg); }
      100% { transform: rotate(-36deg); }
    }
    @keyframes jawBot {
      0% { transform: rotate(6deg); }
      100% { transform: rotate(36deg); }
    }
    .pac-mover {
      animation: pacMove ${durationSec}s linear infinite;
    }
    .pac-rot {
      animation: pacRot ${durationSec}s step-end infinite;
    }
    .pac-jaw-top {
      animation: jawTop 0.16s ease-in-out infinite alternate;
    }
    .pac-jaw-bot {
      animation: jawBot 0.16s ease-in-out infinite alternate;
    }
    ${eatStyles.join('\n    ')}
  </style>

  <!-- Outer Card Shell -->
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16" fill="${REV.card}" stroke="${REV.border}" stroke-width="1.5"/>

  <g clip-path="url(#gridClip)">
    <!-- Base Grid -->
    ${baseRects.join('\n    ')}

    <!-- Active Contribution Squares (eaten as Pac-Man passes) -->
    ${activeRects.join('\n    ')}

    <!-- Animated Pac-Man -->
    <g class="pac-mover">
      <g class="pac-rot">
        <!-- Dark purple outline layer behind both jaws (zero inner seam) -->
        <g class="pac-jaw-top">
          <path d="M -1.2 0 L -8.6 0 A 8.6 8.6 0 0 1 8.6 0 Z" fill="${REV.heading}"/>
        </g>
        <g class="pac-jaw-bot">
          <path d="M -1.2 0 L 8.6 0 A 8.6 8.6 0 0 1 -8.6 0 Z" fill="${REV.heading}"/>
        </g>
        <!-- Solid golden-yellow Pac-Man jaws -->
        <g class="pac-jaw-top">
          <path d="M 0 0 L -7.4 0 A 7.4 7.4 0 0 1 7.4 0 Z" fill="#FFC83D"/>
        </g>
        <g class="pac-jaw-bot">
          <path d="M 0 0 L 7.4 0 A 7.4 7.4 0 0 1 -7.4 0 Z" fill="#FFC83D"/>
        </g>
        <circle cx="1.0" cy="-3.3" r="1.25" fill="${REV.heading}"/>
      </g>
    </g>
  </g>

  <!-- Footer label & REV scale legend -->
  <circle cx="38" cy="143" r="3.5" fill="#FFC83D" stroke="#5E1B8C" stroke-width="0.9"/>
  <text x="48" y="147" font-family="${FONT_FAMILY}" font-size="11" font-weight="600" fill="${REV.body}">Live contribution graph</text>

  <text x="716" y="147" font-family="${FONT_FAMILY}" font-size="10.5" font-weight="600" fill="${REV.body}">Less</text>
  ${legendBoxes}
  <text x="819" y="147" font-family="${FONT_FAMILY}" font-size="10.5" font-weight="600" fill="${REV.body}">More</text>
</svg>
`;
}

function getCountdownInfo() {
  // Use WIB (UTC+7) so Nov 11 starts & ends at midnight Indonesia time
  const wibNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const year = wibNow.getUTCFullYear();
  const month = wibNow.getUTCMonth() + 1;
  const day = wibNow.getUTCDate();

  const isBirthday = month === 11 && day === 11;
  const targetYear = month > 11 || (month === 11 && day > 11) ? year + 1 : year;
  const todayMs = Date.UTC(year, month - 1, day);
  const targetMs = Date.UTC(targetYear, 10, 11); // Nov = 10 (0-indexed)
  const prevTargetMs = Date.UTC(targetYear - 1, 10, 11);

  const daysLeft = Math.max(0, Math.round((targetMs - todayMs) / 86400000));
  const cycleDays = Math.max(1, Math.round((targetMs - prevTargetMs) / 86400000));
  const progress = Math.min(1, Math.max(0.02, (cycleDays - daysLeft) / cycleDays));

  // Calendar months + remaining days breakdown
  let months = (targetYear - year) * 12 + (11 - month);
  let remDays = 11 - day;
  if (remDays < 0) {
    months -= 1;
    const prevMonthDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
    remDays = prevMonthDays - day + 11;
  }

  return { isBirthday, targetYear, daysLeft, months, remDays, progress };
}

function buildCountdownSvg(info) {
  const width = 860;
  const height = 148;
  const barW = 408;
  const fillW = Math.max(12, Math.round(barW * info.progress));
  const pctText = `${Math.round(info.progress * 100)}%`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none">
  <style>
    ${OUTFIT_STYLE}
    @keyframes twinkle {
      0%, 100% { opacity: 0.35; transform: scale(0.9); }
      50% { opacity: 1; transform: scale(1.12); }
    }
    .sp1 { transform-box: fill-box; transform-origin: center; animation: twinkle 2.8s ease-in-out infinite; }
    .sp2 { transform-box: fill-box; transform-origin: center; animation: twinkle 3.4s ease-in-out 0.9s infinite; }
  </style>
  <defs>
    <linearGradient id="cdBg" x1="0" y1="0" x2="860" y2="148" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="65%" stop-color="#F8F4FF"/>
      <stop offset="100%" stop-color="#FFF0F9"/>
    </linearGradient>
    <linearGradient id="cdBar" x1="104" y1="0" x2="512" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#B577F2"/>
      <stop offset="100%" stop-color="#FFB5E8"/>
    </linearGradient>
  </defs>

  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16" fill="url(#cdBg)" stroke="${REV.border}" stroke-width="1.5"/>

  <!-- Left 11.11 Calendar / Gift Badge -->
  <rect x="24" y="24" width="64" height="68" rx="14" fill="#FFFFFF" stroke="${REV.border}" stroke-width="1.4"/>
  <rect x="24" y="24" width="64" height="20" rx="14" fill="#B577F2"/>
  <rect x="24" y="34" width="64" height="10" fill="#B577F2"/>
  <text x="56" y="38.5" font-family="${FONT_FAMILY}" font-size="9.5" font-weight="800" letter-spacing="1" fill="#FFFFFF" text-anchor="middle">NOV</text>
  <text x="56" y="75" font-family="${FONT_FAMILY}" font-size="26" font-weight="800" fill="${REV.heading}" text-anchor="middle">11</text>

  <!-- Title & Subtitle -->
  <text x="106" y="45" font-family="${FONT_FAMILY}" font-size="20" font-weight="800" fill="${REV.heading}">Countdown to 11.11 ♪</text>
  <text x="106" y="68" font-family="${FONT_FAMILY}" font-size="13" font-weight="500" fill="${REV.body}">Special birthday surprise unlocks on November 11, ${info.targetYear}</text>

  <!-- Progress Track -->
  <rect x="106" y="84" width="${barW}" height="8" rx="4" fill="#E9DDFB"/>
  <rect x="106" y="84" width="${fillW}" height="8" rx="4" fill="url(#cdBar)"/>
  <text x="106" y="112" font-family="${FONT_FAMILY}" font-size="11" font-weight="600" fill="${REV.body}">${pctText} of the way there · resets automatically after Nov 11</text>

  <!-- Twinkling Sparkles -->
  <path class="sp1" d="M532 34 L534.5 27 L537 34 L544 36.5 L537 39 L534.5 46 L532 39 L525 36.5 Z" fill="#B577F2"/>
  <path class="sp2" d="M548 112 L550 106 L552 112 L558 114 L552 116 L550 122 L548 116 L542 114 Z" fill="#FFB5E8"/>

  <!-- Right Countdown Tiles -->
  <rect x="572" y="24" width="84" height="100" rx="14" fill="#FFFFFF" stroke="${REV.border}" stroke-width="1.3"/>
  <text x="614" y="76" font-family="${FONT_FAMILY}" font-size="34" font-weight="800" fill="${REV.heading}" text-anchor="middle">${info.months}</text>
  <text x="614" y="102" font-family="${FONT_FAMILY}" font-size="11" font-weight="700" letter-spacing="0.8" fill="${REV.body}" text-anchor="middle">MONTHS</text>

  <rect x="668" y="24" width="84" height="100" rx="14" fill="#FFFFFF" stroke="${REV.border}" stroke-width="1.3"/>
  <text x="710" y="76" font-family="${FONT_FAMILY}" font-size="34" font-weight="800" fill="${REV.heading}" text-anchor="middle">${info.remDays}</text>
  <text x="710" y="102" font-family="${FONT_FAMILY}" font-size="11" font-weight="700" letter-spacing="0.8" fill="${REV.body}" text-anchor="middle">DAYS</text>

  <rect x="764" y="24" width="72" height="100" rx="14" fill="#F8F4FF" stroke="${REV.border}" stroke-width="1.3"/>
  <text x="800" y="74" font-family="${FONT_FAMILY}" font-size="24" font-weight="800" fill="${REV.primary}" text-anchor="middle">${info.daysLeft}</text>
  <text x="800" y="100" font-family="${FONT_FAMILY}" font-size="10" font-weight="700" letter-spacing="0.6" fill="${REV.body}" text-anchor="middle">TOTAL</text>
  <text x="800" y="112" font-family="${FONT_FAMILY}" font-size="10" font-weight="700" letter-spacing="0.6" fill="${REV.body}" text-anchor="middle">DAYS</text>
</svg>
`;
}

async function main() {
  const [user, repos, contrib] = await Promise.all([
    fetchJson(`https://api.github.com/users/${USERNAME}`),
    fetchJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100`),
    fetchContributions(),
  ]);

  const stars = repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
  const projectCount = repos.filter(
    (r) => !r.fork && r.name.toLowerCase() !== USERNAME.toLowerCase()
  ).length;

  // Aggregate language bytes across non-fork repos
  const langBytes = new Map();
  for (const r of repos) {
    if (r.fork) continue;
    const langs = await fetchJson(r.languages_url);
    for (const [name, bytes] of Object.entries(langs)) {
      langBytes.set(name, (langBytes.get(name) || 0) + bytes);
    }
  }

  const totalBytes = [...langBytes.values()].reduce((a, b) => a + b, 0) || 1;
  const sorted = [...langBytes.entries()].sort((a, b) => b[1] - a[1]);
  const top4 = sorted.slice(0, 4);
  const otherBytes = sorted.slice(4).reduce((s, [, b]) => s + b, 0);

  const languages = top4.map(([name, bytes], i) => ({
    name,
    pct: (bytes / totalBytes) * 100,
    color: REV.langColors[i],
  }));
  if (otherBytes > 0) {
    languages.push({
      name: 'Other',
      pct: (otherBytes / totalBytes) * 100,
      color: REV.langColors[4],
    });
  }

  const activitySvg = buildActivitySvg({
    stats: {
      contributions: contrib.totalContributions,
      stars,
      followers: user.followers,
      projects: projectCount,
    },
    languages,
  });

  const pacmanSvg = buildPacmanSvg(contrib.cells);
  const countdownInfo = getCountdownInfo();
  const countdownSvg = buildCountdownSvg(countdownInfo);

  fs.mkdirSync(ASSETS_DIR, { recursive: true });
  fs.writeFileSync(path.join(ASSETS_DIR, 'activity.svg'), activitySvg, 'utf8');
  fs.writeFileSync(
    path.join(ASSETS_DIR, 'pacman-activity.svg'),
    pacmanSvg,
    'utf8'
  );
  fs.writeFileSync(
    path.join(ASSETS_DIR, 'countdown.svg'),
    countdownSvg,
    'utf8'
  );

  // Swap hero banner by WIB time-of-day & countdown section on Nov 11 (WIB)
  const wibHour = new Date(Date.now() + 7 * 60 * 60 * 1000).getUTCHours();
  let heroBannerFile = 'banner-night.gif';
  let heroAlt = 'Vanilla-Nya — Good night~ ♪';
  if (wibHour >= 5 && wibHour < 11) {
    heroBannerFile = 'banner-morning.gif';
    heroAlt = 'Vanilla-Nya — Good morning~ ♪';
  } else if (wibHour >= 11 && wibHour < 18) {
    heroBannerFile = 'banner-noon.gif';
    heroAlt = 'Vanilla-Nya — Building for the web.';
  }

  if (fs.existsSync(README_PATH)) {
    let readme = fs.readFileSync(README_PATH, 'utf8');
    const heroBlock = `<!-- HERO_BANNER_START -->
<p align="center">
  <img src="./assets/${heroBannerFile}" alt="${heroAlt}" width="100%" />
</p>
<!-- HERO_BANNER_END -->`;
    const heroRegex = /<!-- HERO_BANNER_START -->[\s\S]*?<!-- HERO_BANNER_END -->/;
    if (heroRegex.test(readme)) {
      readme = readme.replace(heroRegex, heroBlock);
    }

    const block = countdownInfo.isBirthday
      ? `<!-- COUNTDOWN_START -->
<p align="center">
  <img src="./assets/elysia-birthday.gif" width="100%" alt="Happy Birthday Elysia~ ♪ (11.11)" />
</p>
<!-- COUNTDOWN_END -->`
      : `<!-- COUNTDOWN_START -->
<p align="center">
  <img src="./assets/countdown.svg" width="100%" alt="Countdown to 11.11 ♪" />
</p>
<!-- COUNTDOWN_END -->`;
    const markerRegex = /<!-- COUNTDOWN_START -->[\s\S]*?<!-- COUNTDOWN_END -->/;
    if (markerRegex.test(readme)) {
      readme = readme.replace(markerRegex, block);
    }
    fs.writeFileSync(README_PATH, readme, 'utf8');
  }

  console.log(`Active hero banner (WIB hour=${wibHour}): ${heroBannerFile}`);

  console.log(
    `Updated activity.svg (contributions=${contrib.totalContributions}, stars=${stars}, followers=${user.followers}, projects=${projectCount})`
  );
  console.log(
    `Updated pacman-activity.svg (${contrib.cells.length} days, ${contrib.cells.filter((c) => c.level > 0).length} active)`
  );
  console.log(
    `Updated countdown.svg (isBirthday=${countdownInfo.isBirthday}, daysLeft=${countdownInfo.daysLeft}, target=${countdownInfo.targetYear}-11-11)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
