// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Rounds in one game, and the seconds on the clock for each round. */
export const ROUNDS = 8;
export const ROUND_SECONDS = 45;

/** Points for a vowel placed correctly on the first try, before the multiplier. */
export const CORRECT_POINTS = 10;
/** Points lost for a wrong vowel. */
export const WRONG_POINTS = 15;
/** Points lost for asking a witness (a hint). */
export const HINT_POINTS = 40;
/** Hints in one game. */
export const HINTS_PER_GAME = 2;
/** Time bonus per second left when a round is finished. */
export const TIME_BONUS_PER_SECOND = 2;

/** Streak needed for each multiplier step: streak 4 -> x2, 8 -> x3, 12 -> x4. */
export const STREAK_STEPS = [4, 8, 12];

/** Rank titles for the end of a game, by final score. */
export const RANKS = [
  { atLeast: 1500, title: 'Master Word Detective' },
  { atLeast: 1100, title: 'Vowel Vigilante' },
  { atLeast: 750, title: 'Sharp Detective' },
  { atLeast: 400, title: 'Keen Sleuth' },
  { atLeast: 0, title: 'Rookie Sleuth' },
];

export const PALETTE = {
  backdropTop: '#1a2140',
  backdropBottom: '#10142a',
  panel: '#232c4d',
  panelBorder: '#3a4670',
  tile: '#f5efe0',
  tileLetter: '#232a45',
  blank: '#2c355c',
  blankBorder: '#7d8cc9',
  blankMark: '#7d8cc9',
  correct: '#2fae5f',
  wrong: '#d64545',
  gold: '#f2c94c',
  tray: '#3b4a7a',
  trayBorder: '#6b7bb0',
  text: '#eef1f5',
  muted: '#9aa5c4',
  dim: '#5c678c',
  timerLow: '#e5534b',
};

/** The font stack: system fonts only, so the game needs no network and no font file. */
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'vowel-thief.best';
