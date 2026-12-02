// The wordplay itself, with no drawing and no browser in it: a phrase turned into letter slots,
// the vowels stolen out of it, and the answers to "does this vowel belong in that blank?".
// A slot is one character of the phrase: a consonant or punctuation stays on show, a vowel
// becomes a blank the player must fill, and a space is a gap between words.

export const VOWELS = ['A', 'E', 'I', 'O', 'U'];

/** Whether a letter is one of the five vowels the thief steals. */
export function isVowel(letter) {
  return letter === 'A' || letter === 'E' || letter === 'I' || letter === 'O' || letter === 'U';
}

/**
 * The slots of a phrase: `{ ch, vowel, filled, locked, wrongUntil, wrongLetter }`. A consonant
 * or punctuation slot is shown from the start (`filled` holds its letter, `locked` true); a
 * vowel slot starts empty (`filled` null, `locked` false); a space is a slot with no tile at
 * all. A wrong guess marks the blank red until `wrongUntil` and shows `wrongLetter` on it.
 */
export function skeletonSlots(text) {
  const slots = [];
  for (const ch of text) {
    if (ch === ' ') {
      slots.push({ ch: ' ', vowel: false, filled: null, locked: false, wrongUntil: 0, wrongLetter: null });
    } else if (isVowel(ch)) {
      slots.push({ ch, vowel: true, filled: null, locked: false, wrongUntil: 0, wrongLetter: null });
    } else {
      slots.push({ ch, vowel: false, filled: ch, locked: true, wrongUntil: 0, wrongLetter: null });
    }
  }
  return slots;
}

/** How many vowels a phrase hides (the blanks the player must fill to finish the round). */
export function countVowels(text) {
  let count = 0;
  for (const ch of text) if (isVowel(ch)) count += 1;
  return count;
}

/** The indices of the phrase's vowel slots, in order. */
export function vowelSlotIndices(slots) {
  const indices = [];
  for (let index = 0; index < slots.length; index += 1) {
    if (slots[index].vowel) indices.push(index);
  }
  return indices;
}

/** How many vowel slots are filled and locked in. */
export function restoredCount(slots) {
  let count = 0;
  for (const slot of slots) if (slot.vowel && slot.locked) count += 1;
  return count;
}

/** Whether every vowel slot is filled: the round is solved. */
export function isRestored(slots) {
  for (const slot of slots) if (slot.vowel && !slot.locked) return false;
  return true;
}
