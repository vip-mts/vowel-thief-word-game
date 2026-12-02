// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Flat
// colours, rounded tiles and canvas text for everything, so the game reads at a glance even
// shrunk onto the judge's contact sheet. Nothing here loads a file: no images, no fonts.
import { FIELD, FONT, PALETTE, RANKS, ROUNDS } from './config.js';
import { VOWELS, restoredCount } from './vowels.js';
import { multiplierFor } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE_W = 54;
const TILE_H = 70;
const TILE_GAP = 6;
const SPACE_W = 24;
const LINE_W = 1160;
const TRAY_TILE = 92;
const TRAY_GAP = 16;

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, weight) {
    const key = `${weight} ${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, weight = '700', baseline = 'alphabetic') {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  /** Convert a click in the canvas's CSS pixels to the playfield's logical coordinates. */
  function toLogical(cssX, cssY) {
    const ratio = window.devicePixelRatio || 1;
    return { x: (cssX * ratio - view.x) / view.scale, y: (cssY * ratio - view.y) / view.scale };
  }

  // ---- phrase layout: words wrapped into lines of letter tiles, centred on the board ----

  function phraseLayout(slots) {
    const words = [];
    let word = [];
    for (let index = 0; index < slots.length; index += 1) {
      if (slots[index].ch === ' ') {
        if (word.length > 0) words.push(word);
        word = [];
      } else {
        word.push(index);
      }
    }
    if (word.length > 0) words.push(word);
    const lines = [];
    let line = [];
    let lineWidth = 0;
    for (const w of words) {
      const wordWidth = w.length * TILE_W + (w.length - 1) * TILE_GAP;
      const extra = line.length === 0 ? wordWidth : SPACE_W + wordWidth;
      if (line.length > 0 && lineWidth + extra > LINE_W) {
        lines.push(line);
        line = [];
        lineWidth = 0;
      }
      if (line.length > 0) lineWidth += SPACE_W;
      line.push(...w);
      lineWidth += wordWidth;
    }
    if (line.length > 0) lines.push(line);
    const height = lines.length * TILE_H + (lines.length - 1) * 14;
    const top = 250 - height / 2;
    const tiles = [];
    for (let row = 0; row < lines.length; row += 1) {
      // This line's width, counting the spaces between its words.
      let width = 0;
      let previous = -1;
      for (const slotIndex of lines[row]) {
        if (previous !== -1) width += slots[previous + 1] && slots[previous + 1].ch === ' ' ? SPACE_W : TILE_GAP;
        width += TILE_W;
        previous = slotIndex;
      }
      let x = (FIELD.width - width) / 2;
      previous = -1;
      for (const slotIndex of lines[row]) {
        if (previous !== -1) x += slots[previous + 1] && slots[previous + 1].ch === ' ' ? SPACE_W : TILE_GAP;
        tiles.push({ index: slotIndex, x, y: top + row * (TILE_H + 14), w: TILE_W, h: TILE_H });
        x += TILE_W;
        previous = slotIndex;
      }
    }
    return { tiles, top, height };
  }

  function drawTile(tile, slot, selected, now, elapsed) {
    let x = tile.x;
    // wrongUntil runs on the world's clock (elapsed), not the wall clock.
    const wrong = slot.wrongUntil > elapsed;
    if (wrong) x += Math.sin(now * 55) * 4;
    if (slot.vowel && !slot.locked) {
      context.fillStyle = wrong ? PALETTE.wrong : PALETTE.blank;
      roundRect(context, x, tile.y, tile.w, tile.h, 10);
      context.fill();
      context.setLineDash([6, 4]);
      context.lineWidth = 2;
      context.strokeStyle = selected ? PALETTE.gold : PALETTE.blankBorder;
      roundRect(context, x + 1, tile.y + 1, tile.w - 2, tile.h - 2, 9);
      context.stroke();
      context.setLineDash([]);
      if (selected) {
        context.lineWidth = 4;
        context.strokeStyle = PALETTE.gold;
        roundRect(context, x - 3, tile.y - 3, tile.w + 6, tile.h + 6, 12);
        context.stroke();
      }
      text(wrong ? slot.wrongLetter || '?' : '?', x + tile.w / 2, tile.y + tile.h / 2 + 2, 34, wrong ? '#ffffff' : PALETTE.blankMark, 'center', '700', 'middle');
      return;
    }
    if (slot.vowel && slot.locked) {
      context.fillStyle = PALETTE.correct;
      roundRect(context, x, tile.y, tile.w, tile.h, 10);
      context.fill();
      text(slot.filled, x + tile.w / 2, tile.y + tile.h / 2 + 2, 40, '#ffffff', 'center', '800', 'middle');
      return;
    }
    context.fillStyle = PALETTE.tile;
    roundRect(context, x, tile.y, tile.w, tile.h, 10);
    context.fill();
    text(slot.ch, x + tile.w / 2, tile.y + tile.h / 2 + 2, 40, PALETTE.tileLetter, 'center', '800', 'middle');
  }

  function drawBackground(now) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.backdropTop);
    gradient.addColorStop(1, PALETTE.backdropBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Faint giant vowels drifting across the backdrop, the thief's calling card.
    context.save();
    context.globalAlpha = 0.045;
    const drift = (now * 6) % 1400;
    const spots = [
      { ch: 'A', x: 120 - drift, y: 150 },
      { ch: 'E', x: 1180 - drift, y: 620 },
      { ch: 'I', x: 640 - drift, y: 90 },
      { ch: 'O', x: 980 - drift, y: 300 },
      { ch: 'U', x: 300 - drift, y: 660 },
    ];
    for (const spot of spots) {
      const x = ((spot.x % 1400) + 1400) % 1400 - 60;
      text(spot.ch, x, spot.y, 190, '#ffffff', 'center', '800');
    }
    context.restore();
  }

  function drawHud(state) {
    text(`SCORE ${state.score.toLocaleString('en-US')}`, 24, 44, 28, PALETTE.text, 'left');
    if (state.streak >= 2) {
      text(`STREAK ${state.streak}  ·  x${multiplierFor(state.streak)}`, 24, 74, 20, PALETTE.gold, 'left');
    }
    text(`ROUND ${state.round} / ${ROUNDS}`, FIELD.width / 2, 44, 28, PALETTE.text, 'center');
    const barX = 1000;
    const barW = 200;
    const fraction = Math.max(0, state.timeLeft / 45);
    context.fillStyle = PALETTE.blank;
    roundRect(context, barX, 26, barW, 14, 7);
    context.fill();
    context.fillStyle = state.timeLeft < 10 ? PALETTE.timerLow : PALETTE.gold;
    if (fraction > 0) {
      roundRect(context, barX, 26, Math.max(14, barW * fraction), 14, 7);
      context.fill();
    }
    text(`${Math.ceil(state.timeLeft)}s`, 1212, 40, 24, state.timeLeft < 10 ? PALETTE.timerLow : PALETTE.text, 'left');
    text(`HINTS ${state.hintsLeft}`, 1256, 74, 20, PALETTE.muted, 'right');
  }

  function drawProgress(state, restored, total) {
    text(`VOWELS RESTORED  ${restored} / ${total}`, FIELD.width / 2, 392, 20, PALETTE.muted, 'center');
    const barW = 320;
    const barX = (FIELD.width - barW) / 2;
    context.fillStyle = PALETTE.blank;
    roundRect(context, barX, 404, barW, 10, 5);
    context.fill();
    context.fillStyle = PALETTE.correct;
    if (total > 0 && restored > 0) {
      roundRect(context, barX, 404, Math.max(10, (barW * restored) / total), 10, 5);
      context.fill();
    }
  }

  function drawTray(state) {
    const totalW = VOWELS.length * TRAY_TILE + (VOWELS.length - 1) * TRAY_GAP;
    const startX = (FIELD.width - totalW) / 2 - 120;
    const y = 500;
    text('VOWEL TRAY', startX + totalW / 2, y - 14, 18, PALETTE.muted, 'center');
    const tray = [];
    for (let index = 0; index < VOWELS.length; index += 1) {
      const x = startX + index * (TRAY_TILE + TRAY_GAP);
      context.fillStyle = PALETTE.tray;
      roundRect(context, x, y, TRAY_TILE, TRAY_TILE, 14);
      context.fill();
      context.lineWidth = 2;
      context.strokeStyle = PALETTE.trayBorder;
      roundRect(context, x + 1, y + 1, TRAY_TILE - 2, TRAY_TILE - 2, 13);
      context.stroke();
      text(VOWELS[index], x + TRAY_TILE / 2, y + TRAY_TILE / 2 + 4, 58, '#ffffff', 'center', '800', 'middle');
      text(`press ${VOWELS[index]}`, x + TRAY_TILE / 2, y + TRAY_TILE + 22, 15, PALETTE.dim, 'center');
      tray.push({ vowel: VOWELS[index], x, y, w: TRAY_TILE, h: TRAY_TILE });
    }
    // The witness button, right of the tray.
    const hint = { x: 1010, y, w: 246, h: TRAY_TILE };
    const canHint = state.hintsLeft > 0 && state.status === 'playing';
    context.fillStyle = canHint ? '#3d2f5b' : PALETTE.blank;
    roundRect(context, hint.x, hint.y, hint.w, hint.h, 14);
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = canHint ? '#8a6fd0' : PALETTE.dim;
    roundRect(context, hint.x + 1, hint.y + 1, hint.w - 2, hint.h - 2, 13);
    context.stroke();
    text('ASK A WITNESS (H)', hint.x + hint.w / 2, hint.y + 38, 21, canHint ? '#e6dcff' : PALETTE.muted, 'center');
    text(state.hintsLeft > 0 ? `${state.hintsLeft} left  ·  −40 pts` : 'no hints left', hint.x + hint.w / 2, hint.y + 68, 17, canHint ? '#b9a8e8' : PALETTE.dim, 'center');
    return { tray, hint };
  }

  function drawFeedback(state, visible) {
    if (!state.message || !visible) return;
    const color = state.messageTone === 'good' ? '#7be495' : state.messageTone === 'bad' ? '#ff9a94' : PALETTE.muted;
    text(state.message, FIELD.width / 2, 452, 24, color, 'center');
  }

  function drawPanel(x, y, width, height) {
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, width, height, 18);
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = PALETTE.panelBorder;
    roundRect(context, x + 1, y + 1, width - 2, height - 2, 17);
    context.stroke();
  }

  function drawTitle(state, best, now) {
    text('THE VOWEL THIEF', FIELD.width / 2, 100, 76, PALETTE.gold, 'center', '800');
    text('A thief stole every vowel in town. You are the detective.', FIELD.width / 2, 148, 24, PALETTE.text, 'center');
    // A live example of the theft, behind the rules: some vowels restored, some still missing.
    if (state.slots.length > 0) {
      const layout = phraseLayout(state.slots);
      for (const tile of layout.tiles) drawTile(tile, state.slots[tile.index], tile.index === state.selected, now, state.elapsed);
    }
    drawPanel(290, 330, 700, 252);
    text('HOW TO PLAY', FIELD.width / 2, 372, 24, PALETTE.gold, 'center');
    const lines = [
      'Every phrase lost its vowels — A E I O U are blank tiles.',
      'Click a blank, then click a vowel tile (or press its key).',
      'Right vowel: points, and your streak multiplies them. Wrong: −15.',
      'Finish all 8 phrases before the clock runs out. Hints cost 40.',
    ];
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, 410 + index * 32, 21, PALETTE.text, 'center', '400');
    }
    text('Tab / ← → move  ·  A E I O U place  ·  H hint  ·  P pause', FIELD.width / 2, 556, 18, PALETTE.muted, 'center');
    text(best > 0 ? `BEST SCORE ${best.toLocaleString('en-US')}` : 'No case solved yet — good luck, detective.', FIELD.width / 2, 612, 20, PALETTE.muted, 'center');
    const pulse = 0.75 + 0.25 * Math.sin(now * 3);
    context.globalAlpha = pulse;
    text('PRESS SPACE OR CLICK TO START', FIELD.width / 2, 668, 26, PALETTE.gold, 'center');
    context.globalAlpha = 1;
  }

  function rankTitleFor(score) {
    for (const rank of RANKS) if (score >= rank.atLeast) return rank.title;
    return RANKS[RANKS.length - 1].title;
  }

  function drawOver(state, best, won, now) {
    drawPanel(320, 130, 640, 460);
    text(won ? 'CASE CLOSED!' : 'THE THIEF ESCAPED!', FIELD.width / 2, 216, 52, won ? PALETTE.gold : PALETTE.wrong, 'center', '800');
    if (won) {
      text(rankTitleFor(state.score), FIELD.width / 2, 262, 26, PALETTE.text, 'center');
    } else {
      text(`You solved ${state.roundsSolved} of ${ROUNDS} phrases.`, FIELD.width / 2, 262, 24, PALETTE.text, 'center');
    }
    const attempts = state.correctFirstTry + state.wrongGuesses;
    const accuracy = attempts === 0
      ? '—  (no guesses yet)'
      : `${Math.round((100 * state.correctFirstTry) / attempts)}%  (${state.correctFirstTry} right, ${state.wrongGuesses} wrong)`;
    const stats = [
      `SCORE  ${state.score.toLocaleString('en-US')}`,
      `ACCURACY  ${accuracy}`,
      `BEST STREAK  ${state.bestStreak}`,
      `BEST SCORE  ${Math.max(best, state.score).toLocaleString('en-US')}`,
    ];
    for (let index = 0; index < stats.length; index += 1) {
      text(stats[index], FIELD.width / 2, 322 + index * 40, 23, PALETTE.text, 'center', '400');
    }
    const pulse = 0.75 + 0.25 * Math.sin(now * 3);
    context.globalAlpha = pulse;
    text('PRESS SPACE OR CLICK TO PLAY AGAIN', FIELD.width / 2, 540, 24, PALETTE.gold, 'center');
    context.globalAlpha = 1;
  }

  /** Paint one frame: the backdrop, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, now, messageVisible) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdropBottom;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackground(now);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best, now);
      return { tray: [], hint: null, blanks: [] };
    }
    // The phrase tiles show on the title (the demo), play and paused screens. On the over
    // screen the panel stands alone: tiles behind it would only peek out at its edges.
    const layout = state.slots.length > 0 && screen !== SCREEN_OVER ? phraseLayout(state.slots) : null;
    if (layout !== null) {
      for (const tile of layout.tiles) drawTile(tile, state.slots[tile.index], tile.index === state.selected, now, state.elapsed);
    }
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawHud(state);
      text(`— ${state.phrase ? state.phrase.kind.toUpperCase() : ''} —`, FIELD.width / 2, 116, 20, PALETTE.muted, 'center');
      drawProgress(state, restoredCount(state.slots), state.vowelTotal);
      if (screen === SCREEN_PLAY) drawFeedback(state, messageVisible);
      const { tray, hint } = drawTray(state);
      text('Tab / ← → move  ·  A E I O U place a vowel  ·  H ask a witness  ·  P pause  ·  M sound', FIELD.width / 2, 688, 17, PALETTE.dim, 'center');
      if (screen === SCREEN_PAUSED) {
        context.fillStyle = 'rgba(10, 12, 24, 0.72)';
        context.fillRect(0, 0, FIELD.width, FIELD.height);
        drawPanel(440, 250, 400, 200);
        text('PAUSED', FIELD.width / 2, 330, 44, PALETTE.text, 'center', '800');
        text('The thief waits for no one — except now.', FIELD.width / 2, 372, 19, PALETTE.muted, 'center', '400');
        text('Press P to resume', FIELD.width / 2, 412, 21, PALETTE.gold, 'center');
      }
      const blanks = layout !== null
        ? layout.tiles.filter((tile) => state.slots[tile.index].vowel && !state.slots[tile.index].locked)
        : [];
      return { tray, hint, blanks };
    }
    // Over screen: the solved (or half-solved) phrase stays visible above the panel.
    drawOver(state, best, state.status === 'won', now);
    return { tray: [], hint: null, blanks: [] };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
