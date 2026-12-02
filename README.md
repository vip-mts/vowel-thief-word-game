# The Vowel Thief

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![Rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/vip-mts/vowel-thief-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![Reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/vip-mts/vowel-thief-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Entry for the make.fun bounty [Build a Word Game People Want to Play](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) — a small, complete, original word game that runs in desktop Chrome with no install and no network.

## The game

A thief stole every vowel in town. You are the detective: put the vowels back before the thief escapes.

Each round shows a familiar phrase — an idiom, proverb or saying — with all its vowels (A E I O U) stolen and replaced by blank tiles. Click a blank, then click a vowel tile in the tray (or press its key) to put the vowel back. A right vowel locks in green and pays points; a wrong one costs 15 points, breaks your streak, and draws a taunt from the thief. Consecutive right vowels multiply the points (×2 at a streak of 4, ×3 at 8, ×4 at 12). Finish the phrase before the 45-second clock runs out to bank a time bonus, then take the next of 8 phrases. Stuck? Ask a witness (H): it reveals one blank for 40 points, twice a game. Solve all 8 phrases and the case is closed — with a rank, from Rookie Sleuth to Master Word Detective.

## How to play

Serve `game/` with any static server and open `index.html` — or, for local play:

```sh
node serve.ts
# then open http://localhost:8080
```

- **Click a blank** (or Tab / ← → to move between blanks), then **click a vowel tile** or **press A E I O U** to place that vowel.
- **H** asks a witness (reveals one blank, −40 pts, 2 per game). **P** pauses. **M** mutes. **Space** starts and plays again.
- Best score is kept in the browser between visits.

## Files

- `game/index.html` — the page; `game/src/` holds the game, one file per job: `config.js` (tuning and colours), `phrases.js` (the 78 idioms and proverbs), `vowels.js` (the wordplay: stealing and restoring vowels), `world.js` (rounds, clock, score, streak, hints), `input.js`, `audio.js` (tiny WebAudio blips, no audio files), `render.js` (all drawing), `shots.js` (the staged screenshot scenes), `main.js` (boot and the game loop).
- `main.ts` — the hand-in program (Node 22): copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `screenshots/` — four real renders of the game in a browser: the title and how-to-play screen, a round in progress, the case-closed win screen, and the thief-escaped lose screen. Reproduce them with `?shot=start|play|win|lose&seed=1` (see `shots.json`).
