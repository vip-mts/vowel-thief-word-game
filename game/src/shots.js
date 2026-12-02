// The screenshot scenes behind ?shot=start|play|win|lose. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot that always
// places the right vowel (and, in the play scene, one wrong one on purpose, so the frame shows
// the game's feedback), so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { STEP } from './config.js';
import { EVENT_GAME_LOST } from './world.js';
import { vowelSlotIndices } from './vowels.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Seconds of the clock the play scene burns before its frame, so the timer reads mid-round. */
const PLAY_BURN_SECONDS = 18;

/** Fill the first `fraction` of the round's blanks with their true vowels. */
function fillSome(world, fraction) {
  const state = world.state;
  const vowels = vowelSlotIndices(state.slots);
  const count = Math.floor(vowels.length * fraction);
  for (let index = 0; index < count; index += 1) {
    const slotIndex = vowels[index];
    world.selectSlot(slotIndex);
    world.placeVowel(state.slots[slotIndex].ch);
  }
}

/** Play one whole round to the end, placing every vowel correctly. The round changes under us
 * when it is solved, so the open blanks are re-read after every placement. */
function solveRound(world) {
  const round = world.state.round;
  while (world.state.status === 'playing' && world.state.round === round) {
    const state = world.state;
    const open = vowelSlotIndices(state.slots).filter((index) => !state.slots[index].locked);
    if (open.length === 0) break;
    world.selectSlot(open[0]);
    world.placeVowel(state.slots[open[0]].ch);
  }
}

/** Run the world forward `seconds` of clock time, one fixed step at a time. */
function burn(world, seconds) {
  for (let step = 0; step < Math.round(seconds / STEP); step += 1) world.step(STEP);
}

/**
 * Set `world` to the named scene (start, play, win or lose; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.newGame();
  if (name !== 'play' && name !== 'win' && name !== 'lose') {
    // Title: a live example of the theft — a phrase with some vowels restored, some missing.
    fillSome(world, 0.45);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // A round in progress: round 1 solved first (so the score reads like a game in progress),
    // then round 2's phrase with most vowels restored, the clock partway down, and one wrong
    // guess just made, so the frame shows the game's feedback and the thief's taunt.
    solveRound(world);
    fillSome(world, 0.6);
    burn(world, PLAY_BURN_SECONDS);
    const state = world.state;
    const open = vowelSlotIndices(state.slots).filter((index) => !state.slots[index].locked);
    if (open.length > 0) {
      const slotIndex = open[0];
      world.selectSlot(slotIndex);
      const wrong = ['A', 'E', 'I', 'O', 'U'].find((vowel) => vowel !== state.slots[slotIndex].ch);
      world.placeVowel(wrong);
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'win') {
    // A game won: solve every round, as a perfect player would.
    while (world.state.status === 'playing') {
      solveRound(world);
      if (world.state.status === 'playing') burn(world, 0.5);
    }
    const won = world.state.status === 'won';
    return { screen: won ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // Lose: stand still and let the clock run out on round 1.
  let events = 0;
  for (let step = 0; step < 6000 && !(events & EVENT_GAME_LOST) && world.state.status === 'playing'; step += 1) {
    events = world.step(STEP);
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
