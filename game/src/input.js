// Keyboard and pointer input. Vowel keys (A E I O U) place a vowel in the selected blank, Tab
// and the arrow keys move the selection, H asks a witness, Space or Enter confirms (start or
// play again), P or Escape pauses, M mutes. One-shot presses are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never counted twice; clicks
// are queued with their position, in the canvas's CSS pixels.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HINT = 4;
export const ACTION_MUTE = 8;
export const ACTION_SELECT_NEXT = 16;
export const ACTION_SELECT_PREV = 32;

const VOWEL_KEYS = new Set(['KeyA', 'KeyE', 'KeyI', 'KeyO', 'KeyU']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let actions = 0;
  let vowel = '';
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    if (VOWEL_KEYS.has(event.code)) {
      if (!event.repeat) vowel = event.code.slice(3);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyH') {
      if (!event.repeat) actions |= ACTION_HINT;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (event.code === 'Tab' || event.code === 'ArrowRight' || event.code === 'ArrowDown') {
      if (!event.repeat) actions |= ACTION_SELECT_NEXT;
    } else if (event.code === 'ArrowLeft' || event.code === 'ArrowUp') {
      if (!event.repeat) actions |= ACTION_SELECT_PREV;
    } else {
      return;
    }
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: there is no held-key state here,
  // so nothing needs clearing on blur.
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The vowel key pressed since the last call ('' when none), one letter A/E/I/O/U. */
    takeVowel() {
      const taken = vowel;
      vowel = '';
      return taken;
    },
    /** The clicks since the last call, in the canvas's CSS pixels. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
