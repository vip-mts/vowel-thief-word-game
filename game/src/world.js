// The game's rules and state, with no drawing and no browser in it: the rounds, the clock, the
// score, the streak multiplier, the hints, and winning and losing. step() advances one fixed step
// and returns what happened as bit flags, so the caller can react without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns, except the short feedback
// message strings.
import {
  CORRECT_POINTS,
  HINTS_PER_GAME,
  HINT_POINTS,
  ROUNDS,
  ROUND_SECONDS,
  STREAK_STEPS,
  TIME_BONUS_PER_SECOND,
  WRONG_POINTS,
} from './config.js';
import { PHRASES } from './phrases.js';
import { shuffled } from './random.js';
import { countVowels, isRestored, isVowel, restoredCount, skeletonSlots, vowelSlotIndices } from './vowels.js';

export const EVENT_CORRECT = 1;
export const EVENT_WRONG = 2;
export const EVENT_ROUND_DONE = 4;
export const EVENT_GAME_WON = 8;
export const EVENT_GAME_LOST = 16;
export const EVENT_HINT = 32;

/** The thief's taunts after a wrong vowel, in rotation. */
const TAUNTS = [
  'Not that one — the thief laughs!',
  'Wrong vowel! The thief slips away…',
  'Nope. The thief pockets that vowel.',
  'That vowel belongs to another word!',
];

/** The multiplier for a streak: x1, then x2 at 4, x3 at 8, x4 at 12. */
export function multiplierFor(streak) {
  let multiplier = 1;
  for (const step of STREAK_STEPS) if (streak >= step) multiplier += 1;
  return multiplier;
}

export function createWorld(random) {
  const state = {
    status: 'idle', // idle | playing | won | lost
    round: 0,
    rounds: ROUNDS,
    phrase: null,
    slots: [],
    vowelTotal: 0,
    selected: -1,
    score: 0,
    streak: 0,
    bestStreak: 0,
    timeLeft: ROUND_SECONDS,
    hintsLeft: HINTS_PER_GAME,
    hintsUsed: 0,
    correctFirstTry: 0,
    wrongGuesses: 0,
    roundsSolved: 0,
    message: '',
    messageTone: 'info', // info | good | bad
    messageUntil: 0,
    elapsed: 0,
    tauntIndex: 0,
  };
  let dealt = [];

  function say(text, tone) {
    state.message = text;
    state.messageTone = tone;
    state.messageUntil = state.elapsed + 2.2;
  }

  /** Deal the game's phrases: shuffled, then sorted shortest first so the rounds ramp up. */
  function dealPhrases() {
    const picked = shuffled(PHRASES, random).slice(0, ROUNDS);
    picked.sort((a, b) => countVowels(a.text) - countVowels(b.text));
    return picked;
  }

  function startRound(index) {
    state.round = index + 1;
    state.phrase = dealt[index];
    state.slots = skeletonSlots(state.phrase.text);
    state.vowelTotal = countVowels(state.phrase.text);
    state.timeLeft = ROUND_SECONDS;
    const vowels = vowelSlotIndices(state.slots);
    state.selected = vowels.length > 0 ? vowels[0] : -1;
    say(`${state.phrase.kind} — restore its vowels!`, 'info');
  }

  function resetStats() {
    state.score = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.hintsLeft = HINTS_PER_GAME;
    state.hintsUsed = 0;
    state.correctFirstTry = 0;
    state.wrongGuesses = 0;
    state.roundsSolved = 0;
    state.elapsed = 0;
    state.tauntIndex = 0;
  }

  function newGame() {
    dealt = dealPhrases();
    state.status = 'playing';
    resetStats();
    startRound(0);
  }

  /** Start over with the same dealt phrases (the title demo's deal), fresh score and clock. */
  function replay() {
    state.status = 'playing';
    resetStats();
    startRound(0);
  }

  /** Move the selection to the next (direction 1) or previous (-1) unfilled vowel blank. */
  function selectNext(direction) {
    const vowels = vowelSlotIndices(state.slots).filter((index) => !state.slots[index].locked);
    if (vowels.length === 0) return;
    const at = vowels.indexOf(state.selected);
    const next = at === -1 ? 0 : (at + direction + vowels.length) % vowels.length;
    state.selected = vowels[next];
  }

  /** Select a blank by its slot index; only an unfilled vowel slot can be selected. */
  function selectSlot(index) {
    const slot = state.slots[index];
    if (slot && slot.vowel && !slot.locked) state.selected = index;
  }

  /**
   * Place `vowel` in the selected blank. Returns the event flags. A correct vowel locks in
   * green and pays points times the streak multiplier; a wrong one costs points, breaks the
   * streak and shakes the blank red. A locked or missing selection is a no-op.
   */
  function placeVowel(vowel) {
    if (state.status !== 'playing') return 0;
    const slot = state.slots[state.selected];
    if (!slot || !slot.vowel || slot.locked) return 0;
    if (!isVowel(vowel)) return 0;
    if (vowel === slot.ch) {
      slot.filled = vowel;
      slot.locked = true;
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      state.correctFirstTry += 1;
      const points = CORRECT_POINTS * multiplierFor(state.streak);
      state.score += points;
      let events = EVENT_CORRECT;
      const mult = multiplierFor(state.streak);
      say(mult > 1 ? `${vowel} fits! +${points} (streak x${mult})` : `${vowel} fits! +${points}`, 'good');
      if (isRestored(state.slots)) {
        const bonus = Math.ceil(state.timeLeft) * TIME_BONUS_PER_SECOND;
        state.score += bonus;
        state.roundsSolved += 1;
        events |= EVENT_ROUND_DONE;
        if (state.roundsSolved >= ROUNDS) {
          state.status = 'won';
          events |= EVENT_GAME_WON;
          say('Case closed — every vowel is home!', 'good');
        } else {
          say(`Round solved! Time bonus +${bonus}`, 'good');
          startRound(state.roundsSolved);
        }
      } else {
        selectNext(1);
      }
      return events;
    }
    slot.wrongUntil = state.elapsed + 0.45;
    slot.wrongLetter = vowel;
    state.score = Math.max(0, state.score - WRONG_POINTS);
    state.streak = 0;
    state.wrongGuesses += 1;
    say(`${TAUNTS[state.tauntIndex % TAUNTS.length]} (−${WRONG_POINTS})`, 'bad');
    state.tauntIndex += 1;
    return EVENT_WRONG;
  }

  /**
   * Ask a witness: reveal one random unfilled blank. Costs points and one of the game's hints.
   * Returns the event flags, or 0 when no hint is left or nothing is left to reveal.
   */
  function useHint() {
    if (state.status !== 'playing' || state.hintsLeft <= 0) return 0;
    const open = vowelSlotIndices(state.slots).filter((index) => !state.slots[index].locked);
    if (open.length === 0) return 0;
    const pick = open[Math.floor(random() * open.length)];
    const slot = state.slots[pick];
    slot.filled = slot.ch;
    slot.locked = true;
    state.hintsLeft -= 1;
    state.hintsUsed += 1;
    state.score = Math.max(0, state.score - HINT_POINTS);
    let events = EVENT_HINT;
    say(`A witness whispers: that blank is ${slot.ch} (−${HINT_POINTS})`, 'info');
    if (isRestored(state.slots)) {
      const bonus = Math.ceil(state.timeLeft) * TIME_BONUS_PER_SECOND;
      state.score += bonus;
      state.roundsSolved += 1;
      events |= EVENT_ROUND_DONE;
      if (state.roundsSolved >= ROUNDS) {
        state.status = 'won';
        events |= EVENT_GAME_WON;
        say('Case closed — every vowel is home!', 'good');
      } else {
        say(`Round solved! Time bonus +${bonus}`, 'good');
        startRound(state.roundsSolved);
      }
    } else if (state.selected === pick) {
      selectNext(1);
    }
    return events;
  }

  /** One fixed step: the clock runs down, and a message fades once its time is up. */
  function step(dt) {
    if (state.status !== 'playing') return 0;
    state.elapsed += dt;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.status = 'lost';
      say('Out of time — the thief got away!', 'bad');
      return EVENT_GAME_LOST;
    }
    return 0;
  }

  function messageVisible() {
    return state.elapsed < state.messageUntil;
  }

  return {
    state,
    newGame,
    replay,
    startRound,
    selectNext,
    selectSlot,
    placeVowel,
    useHint,
    step,
    messageVisible,
    restoredCount: () => restoredCount(state.slots),
  };
}
