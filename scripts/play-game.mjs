import fs from 'node:fs';
import path from 'node:path';

const OWNER = 'Vanilla-Nya';
const REPO = 'Vanilla-Nya';
const ROOT = path.resolve(import.meta.dirname, '..');
const STATE_PATH = path.join(ROOT, 'game', 'tictactoe.json');
const GAME_ASSETS_DIR = path.join(ROOT, 'assets', 'game');
const README_PATH = path.join(ROOT, 'README.md');
const OUTFIT_FONT_PATH = path.join(ROOT, 'assets', 'fonts', 'Outfit.woff2');
const OUTFIT_B64 = fs.existsSync(OUTFIT_FONT_PATH)
  ? fs.readFileSync(OUTFIT_FONT_PATH).toString('base64')
  : '';
const OUTFIT_STYLE = OUTFIT_B64
  ? `<style>@font-face { font-family: 'Outfit'; font-style: normal; font-weight: 100 900; src: url('data:font/woff2;base64,${OUTFIT_B64}') format('woff2'); } text { font-family: 'Outfit', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif; }</style>`
  : '';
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
  tintX: '#F8F4FF',
  tintO: '#FFF2FA',
  pinkAccent: '#D4608A',
};

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkWinner(board) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], winLine: line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'draw', winLine: [] };
  }
  return null;
}

function chooseBotMove(board) {
  const empty = [];
  for (let i = 0; i < 9; i++) {
    if (board[i] === null) empty.push(i);
  }
  if (empty.length === 0) return -1;

  // 1. Take winning move if available
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = 'O';
    if (checkWinner(copy)?.winner === 'O') return idx;
  }

  // 2. Block player's immediate win
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = 'X';
    if (checkWinner(copy)?.winner === 'X') return idx;
  }

  // 3. Play center or a playful random/corner move so visitors have a fair chance
  if (board[4] === null && Math.random() < 0.7) return 4;
  const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
  if (corners.length > 0 && Math.random() < 0.75) {
    return corners[Math.floor(Math.random() * corners.length)];
  }
  return empty[Math.floor(Math.random() * empty.length)];
}

function buildCellSvg(index, value, isWinningCell, isFinished) {
  const num = index + 1;
  if (value === 'X') {
    const bg = isWinningCell ? '#EFE2FF' : REV.tintX;
    const stroke = isWinningCell ? REV.heading : REV.primary;
    const sw = isWinningCell ? 2.4 : 1.6;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96" fill="none">
  <rect x="2" y="2" width="92" height="92" rx="18" fill="${bg}" stroke="${stroke}" stroke-width="${sw}"/>
  <path d="M30 30 L66 66 M66 30 L30 66" stroke="${REV.heading}" stroke-width="8" stroke-linecap="round"/>
</svg>
`;
  }

  if (value === 'O') {
    const bg = isWinningCell ? '#FFE4F4' : REV.tintO;
    const stroke = isWinningCell ? REV.pinkAccent : REV.secondary;
    const sw = isWinningCell ? 2.4 : 1.6;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96" fill="none">
  <rect x="2" y="2" width="92" height="92" rx="18" fill="${bg}" stroke="${stroke}" stroke-width="${sw}"/>
  <circle cx="48" cy="48" r="20" stroke="${REV.primary}" stroke-width="8"/>
  <circle cx="48" cy="48" r="20" stroke="${REV.secondary}" stroke-width="2.5" stroke-dasharray="6 10"/>
</svg>
`;
  }

  // Empty clickable cell
  const opacity = isFinished ? '0.45' : '1';
  const hintColor = isFinished ? '#D8CEF0' : '#C9B3E8';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96" fill="none">
  ${OUTFIT_STYLE}
  <g opacity="${opacity}">
    <rect x="2" y="2" width="92" height="92" rx="18" fill="${REV.card}" stroke="${REV.border}" stroke-width="1.5"/>
    <rect x="9" y="9" width="78" height="78" rx="13" fill="${REV.bg}"/>
    <circle cx="48" cy="48" r="4" fill="${hintColor}"/>
    <text x="80" y="82" font-family="${FONT_FAMILY}" font-size="10" font-weight="700" fill="${hintColor}" text-anchor="end">${num}</text>
  </g>
</svg>
`;
}

function buildStatusSvg(state) {
  let message = 'Click any empty tile below to play!';
  let badge = 'YOUR TURN (X)';
  let badgeBg = REV.tintX;
  let badgeColor = REV.heading;

  if (state.status === 'won') {
    if (state.winner === 'X') {
      message = 'You beat Elysia! Start a new round below.';
      badge = 'YOU WIN!';
      badgeBg = '#EFE2FF';
      badgeColor = REV.heading;
    } else if (state.winner === 'O') {
      message = 'Elysia won this round! Try a rematch.';
      badge = 'ELYSIA WINS';
      badgeBg = REV.tintO;
      badgeColor = REV.pinkAccent;
    } else {
      message = "It's a draw! Play another round.";
      badge = 'DRAW';
      badgeBg = REV.bg;
      badgeColor = REV.body;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="92" viewBox="0 0 380 92" fill="none">
  ${OUTFIT_STYLE}
  <rect x="1" y="1" width="378" height="90" rx="16" fill="${REV.card}" stroke="${REV.border}" stroke-width="1.5"/>

  <rect x="16" y="14" width="114" height="22" rx="11" fill="${badgeBg}" stroke="${REV.border}" stroke-width="1"/>
  <text x="73" y="29" font-family="${FONT_FAMILY}" font-size="10" font-weight="800" letter-spacing="0.8" fill="${badgeColor}" text-anchor="middle">${badge}</text>

  <text x="362" y="29" font-family="${FONT_FAMILY}" font-size="11.5" font-weight="700" fill="${REV.body}" text-anchor="end">You ${state.scores.player}  ·  Draw ${state.scores.draws}  ·  Elysia ${state.scores.bot}</text>

  <line x1="16" y1="47" x2="364" y2="47" stroke="${REV.border}" stroke-width="1"/>

  <text x="190" y="71" font-family="${FONT_FAMILY}" font-size="13" font-weight="600" fill="${REV.heading}" text-anchor="middle">${message}</text>
</svg>
`;
}

function buildNewGameBtnSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="156" height="38" viewBox="0 0 156 38" fill="none">
  ${OUTFIT_STYLE}
  <rect x="1" y="1" width="154" height="36" rx="11" fill="${REV.card}" stroke="${REV.border}" stroke-width="1.5"/>
  <path d="M29 19 A7 7 0 1 1 31 24" stroke="${REV.primary}" stroke-width="2" stroke-linecap="round"/>
  <path d="M26 16 L29 20 L33 17" stroke="${REV.primary}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="90" y="23.5" font-family="${FONT_FAMILY}" font-size="12.5" font-weight="700" fill="${REV.heading}" text-anchor="middle">New Game</text>
</svg>
`;
}

function issueUrl(title, body) {
  return `https://github.com/${OWNER}/${REPO}/issues/new?title=${encodeURIComponent(
    title
  )}&body=${encodeURIComponent(body)}`;
}

function renderReadmeBlock(state) {
  const isFinished = state.status !== 'playing';
  const rows = [0, 1, 2].map((r) => {
    const cols = [0, 1, 2].map((c) => {
      const idx = r * 3 + c;
      const val = state.board[idx];
      const imgTag = `<img src="./assets/game/cell-${idx}.svg" width="88" height="88" alt="Tile ${idx + 1}${val ? ` (${val})` : ''}" />`;
      if (val === null && !isFinished) {
        const url = issueUrl(
          `ttt:move:${idx}`,
          `Click **"Submit new issue"** to place **X** on tile **${idx + 1}**!\n\n*(GitHub Actions will record your move, let Elysia reply, and close this issue automatically.)*`
        );
        return `<a href="${url}">${imgTag}</a>`;
      }
      return imgTag;
    });
    return `  ${cols.join('&nbsp;')}`;
  });

  const newGameUrl = issueUrl(
    'ttt:new',
    'Click **"Submit new issue"** to reset the REV Tic-Tac-Toe board for a fresh round!'
  );

  return `<!-- GAME_BOARD_START -->
<p align="center">
  <img src="./assets/game/status.svg" width="380" alt="REV Tic-Tac-Toe Status" />
</p>

<p align="center">
${rows.join('<br />\n')}
</p>

<p align="center">
  <a href="${newGameUrl}">
    <img src="./assets/game/btn-new-game.svg" height="38" alt="New Game" />
  </a>
</p>
<!-- GAME_BOARD_END -->`;
}

function applyCommand(state, title) {
  const trimmed = (title || '').trim();
  if (trimmed === 'ttt:new') {
    state.board = [null, null, null, null, null, null, null, null, null];
    state.status = 'playing';
    state.winner = null;
    state.winLine = [];
    state.lastMoveBy = null;
    state.lastCell = null;
    return 'Started a fresh REV Tic-Tac-Toe round! Your turn (X).';
  }

  const moveMatch = trimmed.match(/^ttt:move:([0-8])$/);
  if (!moveMatch) {
    return null;
  }

  const idx = Number(moveMatch[1]);
  if (state.status !== 'playing') {
    return 'This round has already finished. Click **New Game** to start a fresh round!';
  }
  if (state.board[idx] !== null) {
    return `Tile ${idx + 1} is already taken! Refresh the profile to see the latest board.`;
  }

  // Player move (X)
  state.board[idx] = 'X';
  state.lastMoveBy = 'X';
  state.lastCell = idx;

  let result = checkWinner(state.board);
  if (result) {
    state.status = 'won';
    state.winner = result.winner;
    state.winLine = result.winLine;
    state.totalGames += 1;
    if (result.winner === 'X') state.scores.player += 1;
    else state.scores.draws += 1;
    return result.winner === 'X'
      ? `Placed **X** on tile ${idx + 1} — **You win!** 🎉`
      : `Placed **X** on tile ${idx + 1} — **It's a draw!**`;
  }

  // Bot move (O)
  const botIdx = chooseBotMove(state.board);
  if (botIdx >= 0) {
    state.board[botIdx] = 'O';
    state.lastMoveBy = 'O';
    state.lastCell = botIdx;
    result = checkWinner(state.board);
    if (result) {
      state.status = 'won';
      state.winner = result.winner;
      state.winLine = result.winLine;
      state.totalGames += 1;
      if (result.winner === 'O') state.scores.bot += 1;
      else state.scores.draws += 1;
      return result.winner === 'O'
        ? `Placed **X** on tile ${idx + 1}. Elysia placed **O** on tile ${botIdx + 1} and won this round!`
        : `Placed **X** on tile ${idx + 1}, Elysia played tile ${botIdx + 1} — **It's a draw!**`;
    }
    return `Placed **X** on tile ${idx + 1}, and Elysia countered with **O** on tile ${botIdx + 1}! Refresh the profile for your next move.`;
  }

  return `Placed **X** on tile ${idx + 1}.`;
}

function main() {
  const state = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  const issueTitle = process.env.ISSUE_TITLE || '';
  const replyMessage = issueTitle ? applyCommand(state, issueTitle) : null;

  if (issueTitle && replyMessage === null) {
    console.log(`Ignoring unrelated issue title: "${issueTitle}"`);
    return;
  }

  fs.mkdirSync(GAME_ASSETS_DIR, { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + '\n', 'utf8');

  const isFinished = state.status !== 'playing';
  for (let i = 0; i < 9; i++) {
    const isWin = state.winLine.includes(i);
    fs.writeFileSync(
      path.join(GAME_ASSETS_DIR, `cell-${i}.svg`),
      buildCellSvg(i, state.board[i], isWin, isFinished),
      'utf8'
    );
  }
  fs.writeFileSync(
    path.join(GAME_ASSETS_DIR, 'status.svg'),
    buildStatusSvg(state),
    'utf8'
  );
  fs.writeFileSync(
    path.join(GAME_ASSETS_DIR, 'btn-new-game.svg'),
    buildNewGameBtnSvg(),
    'utf8'
  );

  // Update README board block if markers exist
  const readme = fs.readFileSync(README_PATH, 'utf8');
  const block = renderReadmeBlock(state);
  const markerRegex = /<!-- GAME_BOARD_START -->[\s\S]*?<!-- GAME_BOARD_END -->/;
  if (markerRegex.test(readme)) {
    const updated = readme.replace(markerRegex, block);
    fs.writeFileSync(README_PATH, updated, 'utf8');
  }

  if (process.env.GITHUB_OUTPUT && replyMessage) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `reply=${replyMessage.replace(/\r?\n/g, ' ')}\n`
    );
  }

  console.log('Generated REV Tic-Tac-Toe assets successfully.');
}

main();
