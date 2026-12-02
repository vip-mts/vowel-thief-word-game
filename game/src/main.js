// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over. Clicks land on letter blanks,
// vowel tiles and the witness button, or anywhere to start and play again.
//
// ?seed=N fixes the phrase deal. ?shot=start|play|win|lose (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  ACTION_CONFIRM,
  ACTION_HINT,
  ACTION_MUTE,
  ACTION_PAUSE,
  ACTION_SELECT_NEXT,
  ACTION_SELECT_PREV,
  createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_CORRECT, EVENT_GAME_LOST, EVENT_GAME_WON, EVENT_HINT, EVENT_ROUND_DONE, EVENT_WRONG } from './world.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, performance.now() / 1000, world.messageVisible());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // The title screen shows a live example of the theft behind its rules: a fresh game whose
  // first phrase is half restored, so the twist reads before a single click.
  world.newGame();
  (function stageTitleDemo() {
    const state = world.state;
    const vowels = [];
    for (let index = 0; index < state.slots.length; index += 1) {
      if (state.slots[index].vowel) vowels.push(index);
    }
    const count = Math.floor(vowels.length * 0.45);
    for (let index = 0; index < count; index += 1) {
      world.selectSlot(vowels[index]);
      world.placeVowel(state.slots[vowels[index]].ch);
    }
    // A demo is not a game in progress: freeze the clock and clear the message.
    state.status = 'idle';
    state.message = '';
  })();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each guess.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    if (screen === SCREEN_TITLE) {
      // The title screen already showed this deal's first phrase half restored; replay it from
      // scratch rather than dealing a new one, so the preview is the game you then play.
      world.replay();
    } else {
      // After a finished game, deal fresh phrases.
      world.newGame();
    }
    screen = SCREEN_PLAY;
    announce(`Playing. Round 1 of 8. Restore the vowels before the clock runs out.`);
  }

  function endGame(won) {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(won
      ? `Case closed. Score ${world.state.score}. Best ${best}.`
      : `The thief escaped. Score ${world.state.score}. Best ${best}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_CORRECT) audio.sound('correct');
    if (events & EVENT_WRONG) {
      audio.sound('wrong');
      announce(world.state.message);
    }
    if (events & EVENT_HINT) audio.sound('hint');
    if (events & EVENT_ROUND_DONE && !(events & EVENT_GAME_WON)) audio.sound('round');
    if (events & EVENT_GAME_WON) {
      audio.sound('win');
      endGame(true);
    }
    if (events & EVENT_GAME_LOST) {
      audio.sound('lose');
      endGame(false);
    }
  }

  function handleClicks(regions) {
    for (const click of input.takeClicks()) {
      audio.unlock();
      const point = renderer.toLogical(click.x, click.y);
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        return;
      }
      if (screen !== SCREEN_PLAY) return;
      for (const blank of regions.blanks) {
        if (point.x >= blank.x && point.x <= blank.x + blank.w && point.y >= blank.y && point.y <= blank.y + blank.h) {
          world.selectSlot(blank.index);
          return;
        }
      }
      for (const tile of regions.tray) {
        if (point.x >= tile.x && point.x <= tile.x + tile.w && point.y >= tile.y && point.y <= tile.y + tile.h) {
          handleEvents(world.placeVowel(tile.vowel));
          return;
        }
      }
      const hint = regions.hint;
      if (hint && point.x >= hint.x && point.x <= hint.x + hint.w && point.y >= hint.y && point.y <= hint.y + hint.h) {
        handleEvents(world.useHint());
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const vowel = input.takeVowel();
    if (actions & ACTION_MUTE) {
      audio.toggleMute();
      announce(audio.muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_HINT) handleEvents(world.useHint());
    if (actions & ACTION_SELECT_NEXT) world.selectNext(1);
    if (actions & ACTION_SELECT_PREV) world.selectNext(-1);
    if (vowel !== '') handleEvents(world.placeVowel(vowel));
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP);
    if (events) handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const regions = renderer.draw(world.state, screen, best, now / 1000, world.messageVisible());
    handleClicks(regions);
  }

  // Leaving the tab pauses a running game rather than letting the clock run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('The Vowel Thief. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
