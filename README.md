[![Tempo — Chess analysis in your browser. See Fischer’s brilliant 17...Be6 against Byrne.](tempo-banner.svg)](https://masoudkarimi4.github.io/Tempo/)

# Tempo

[Open Tempo](https://masoudkarimi4.github.io/Tempo/) · [Puzzles](#puzzles) · [Offline setup](#offline-use-and-privacy) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md)

Tempo lets you review your chess games and practise tactics in your browser. Import a game from Chess.com, paste the moves or open a PGN. Stockfish runs on your device, so you can get started without an account.

The sample game opens just after Bobby Fischer played **17...Be6** against Donald Byrne in 1956. Byrne’s bishop can take Fischer’s queen on b6. Would you take it?

Step forward once to see what happened when Byrne did. Then choose **Best move** to see why Stockfish prefers **18.Qxc3**. You can play out either line on the board and come back to the game whenever you like.

## What’s new in v1.9

Once a review finishes, open **Summary** to see how each player performed. The new **Game Rating** estimates Elo for that game when there are enough moves to judge.

You can also choose separate engines for game reviews and practice. For example, use Stockfish 19 Full to review a game, then switch **Analysis** to **Engine Off** and see if you can find the winning line yourself. The [engine settings](#engine-settings) show download sizes and four strength options, with **Fast** selected on a fresh install.

## Review your own game

Open **Import game** and pick whichever is easiest.

- **Chess.com** — Enter a public username. The latest available month opens first. You can change the month or search by opponent or game ID. If you just finished playing and the game hasn’t appeared yet, download the PGN from Chess.com’s Share menu.
- **Upload file** — Drop in a PGN or text file. If it contains several games, Tempo lets you choose one.
- **Paste game** — Paste the whole PGN or just the moves. Both `1. e4 e5 2. Nf3 Nc6` and `e2e4 e7e5 g1f3` work.

Tempo follows the main line of standard chess games, including games that start from a FEN. Keep the original PGN if you want to preserve comments and side variations. Once the review finishes, the three-dot menu lets you export a fresh copy with Tempo’s annotations.

### Find the turning point

If you only have a minute, start with **Key moments**. Pick a move and compare what you played with **Best move**. To see what your opponent could do next, choose **Best reply**. **Show line** lets you step through the continuation.

You can also click a move on the evaluation chart to jump to that point. Positive scores favour White, negative scores favour Black, and **M** means forced mate. The chart caps the display at ±5 pawns so smaller swings stay visible.

For games with clock data, select a move in **Moves** to see how long the player thought and how much time was left. The **≈** symbol means Tempo estimated the time from the clock readings and increment. If a move’s duration is missing, the running total stops there.

### Try a different move

Drag a piece or tap two squares. Dots show legal destinations and rings mark captures. Tempo opens **Your variation**, where you can play both sides or use **Play reply** to let Stockfish answer. **Try instead** replaces your last move with the engine’s choice.

Use **Undo** to go back a move or **Back to game** to leave the variation. Your experiments won’t change the game’s accuracy, saved review or exported PGN.

### What does Game Rating mean?

**Summary** shows both players’ accuracy, move grades and, once analysis finishes, an estimated Elo for that game. If the PGN includes the players’ ratings, you’ll see those beside their names.

Tempo gives your recorded rating more weight in short games. If a player’s rating is missing, the estimate relies entirely on the moves. A dash means there weren’t enough decisions to make an estimate. Treat the number as a rough guide. It can differ considerably from [Chess.com’s Game Rating](https://support.chess.com/en/articles/10773754-how-is-game-rating-calculated-in-game-review).

## Puzzles

Tempo includes 20,000 puzzles from real Lichess games. Leave **Mixed themes** on if you’d rather work out what to look for. To practise a specific tactic, choose a theme such as forks, sacrifices or mate in two. Each of the four rating bands has 5,000 puzzles, and the ratings come from Lichess.

Watch the opponent’s first move, then play your answer. Tempo plays the defence. If you miss, **Retry** takes back just that move. **Hint** points out the piece, **More help** shows where to move it, and **Solution** reveals the line.

You can go back through the moves you’ve seen without losing your first try. Choose **Return to puzzle** or press **End** to resume. Tempo accepts alternative immediate checkmates, but it can miss other good solutions because it follows the published line.

**History** keeps your last 20 attempts. A solve after a miss is marked **Solved on retry**. Only first tries without help count towards your streak. You can replay an old puzzle without changing the original result. Random draws avoid recent puzzles whenever the selected pool is large enough.

### From my games

After a review finishes, open **Puzzles → From my games**. Stockfish takes a second look at missed wins at depth 12 and turns clear chances into one-move exercises. Some games won’t have one.

If your saved Chess.com username matches a player, Tempo looks at that player’s moves. Otherwise it checks both sides. These exercises are unrated.

## Board controls

Right-drag to draw an orange arrow. Repeat the drag to erase it. Right-click to circle a square, then right-click another square to move the circle. Left-click anywhere on the board to clear your drawings.

Engine arrows start off. Press **A** to see the move Stockfish preferred on the turn you just reviewed. In **Settings → Board**, you can switch from the green best-move arrow to a blue arrow showing the best reply.

| Key | Action |
| --- | --- |
| ← / → | Step back or forward |
| Home / End | Jump to the beginning or end |
| Space | Play or pause |
| F | Flip the board |
| A | Toggle the engine arrow |
| M | Toggle move sounds |
| Enter | With the board focused, type a move such as `a3c3` |
| Esc | Leave a variation or close a dialog |

On a phone, swipe left from an empty square to go forward or right to go back. You can turn off piece animations in **Settings → Board**. Tempo also respects your device’s reduced motion preference.

## Engine settings

Under **Settings → Engine**, **Game review** controls the analysis of the recorded game. **Analysis** controls the replies and grades you get when you try moves yourself. You can use a deeper review while keeping the board responsive, or choose **Engine Off** to work through a line on your own.

| Engine | Size | When it loads |
| --- | --- | --- |
| Stockfish 19 Lite | 1.85 MB | Included in Tempo. Both settings default to Lite. Puzzles always use it. |
| Stockfish 19 Full | 99.2 MB | Downloads from UNPKG the first time you use it, unless you have a verified local copy. |

The sizes include the engine and its neural network. Reviews start on **Fast** (depth 8). **Standard** searches to 11, **Deep** to 15 and **Maximum** to 18. Variations search up to depth 11. **Save for later** keeps the current review’s scores. **Save & reanalyze** runs the review again.

The Elo numbers beside the presets come from Chess.com’s Torch Human settings. They don’t measure how strongly Stockfish plays in Tempo. The Torch entries are disabled.

If Full stalls, choose **Try again** or **Use Lite for this game**. The second option keeps your Full preference for next time. If Lite’s background worker stops responding, **Compatibility** mode runs Lite directly in the page. It limits each position to 750 ms, so the board may pause briefly and the search may finish at a lower depth.

## How the review works

Stockfish compares your move with its preferred line. Tempo estimates how much the move changed your expected result and uses that loss to assign a grade. A move that gives away a pawn in an even position can hurt your score more than the same loss when you’re already winning easily.

**Great** usually means you found a critical defence or breakthrough and the next choice was much worse. **Brilliant** requires a sound material offer. The opponent doesn’t have to accept it. If a grade looks surprising, play through the suggested reply or try a deeper review.

<details>
<summary>Grading and Elo calculations</summary>

[The grading code](src/review.mjs) converts engine evaluations into expected results using a rating-dependent logistic curve. It uses 1500 when the player’s rating is missing. Matching the top move costs nothing. The usual thresholds for Excellent, Good, Inaccuracy and Mistake are losses below 2, 5, 10 and 20 percentage points respectively. Larger losses are Blunders. Book moves, missed wins and exceptional moves can override those grades. Accuracy averages an exponential score for each move.

For Brilliant, Tempo checks for an offer worth at least two points after captures and likely recaptures. Great and Brilliant both exclude routine recaptures, book moves and game-ending moves. In Fast and Standard reviews, the background worker checks up to six candidates again at two extra plies, starting with sacrifices.

Game Rating uses a separate, uncalibrated scale. It skips book moves and positions without a second engine line. Routine moves in nearly decided positions get a quarter of the usual weight. Tempo needs at least five weighted decisions and gives a valid PGN rating the weight of 18 decisions. It rounds the result to the nearest 50 Elo.

</details>

## Offline use and privacy

On GitHub, open [Tempo.html](Tempo.html), choose **Download raw file** and open the saved file in your browser. Lite, the board and the puzzle collection all work offline.

Pasted games and uploaded files stay on your device. Looking up a username sends the username and archive requests to [Chess.com’s public API](https://support.chess.com/en/articles/9650547-what-is-the-pubapi-and-how-do-i-use-it). Downloading Full doesn’t send your game to UNPKG.

**My games** keeps up to 20 completed reviews in this browser. Puzzle history is separate and can include player names and positions. The hosted site, downloaded file and local server each have their own storage. If your history looks empty, check which copy you opened. Clearing site data removes your saved games, attempts and settings.

## Run, build and test the source

Use Node.js 20 or newer. There’s no install step. Run these commands from the project root.

| Command | What it does |
| --- | --- |
| `npm start` | Starts [the local app](http://127.0.0.1:4391) and a local relay for Chess.com archives. |
| `npm test` | Rebuilds the app and runs the Node tests with a simulated browser and mock archive data. |
| `npm run build` | Regenerates `Tempo.html` and `docs/index.html`. Commit both when the app changes. GitHub Pages serves `/docs` on `main`. |
| `npm run refresh-data` | Recalculates the opening index and sample analysis. Run the build afterwards. |

For offline Full reviews with the local server, save [Stockfish 19 Full](https://unpkg.com/stockfish@19.0.2/bin/stockfish-19-single.wasm) as `vendor/stockfish-19-single.wasm` and reload. Tempo verifies the file’s SHA-256 digest before use and tries UNPKG if the local file is missing or invalid. The Full engine test looks there or at `TEMPO_FULL_WASM` and skips if neither is available.

## Third-party credits and corresponding source

- [Lichess open puzzle database](https://database.lichess.org/#puzzles), CC0. The current pack includes 5,000 puzzles per rating band. Each had at least 1,000 plays, a rating deviation of 80 or less and a popularity score of at least 95 at selection. Stockfish 19 Lite checked the solver moves at depth 11.
- Older History entries remain playable via [aKevinM’s 999-row sample](https://github.com/aKevinM/Lichess-Puzzles-Analysis/blob/main/lichess_db_puzzle_sample.csv) (Git blob `a02d7a2602f9f492c7134593350e038e2c64b11c`). The compact pack retains puzzle IDs, starting positions, moves, ratings, themes and game links. Mate-in-one tags were filled from the final board where missing.
- The four board sounds are existing, unmodified WAV effects from [chessvault-app/chess-sounds-gen](https://github.com/chessvault-app/chess-sounds-gen/tree/main/out/wav), GPL-3.0-or-later. The original move-self, move-opponent, capture and castle samples are base64 encoded in vendor/board-sounds.json. See vendor/Stockfish-LICENSE.txt for the GPL v3 text.
- [Stockfish.js v19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) Full single-threaded wrapper and optional WebAssembly engine from stockfish@19.0.2, GPLv3.
- [Stockfish.js v19.0.1](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.1), by Nathan Rugg, the Stockfish developers and contributors. The unmodified stockfish-19-lite-single.js and .wasm release files include the small network by Chris Bao. [Exact corresponding source and build instructions](https://github.com/nmrugg/stockfish.js/tree/v19.0.1). [Source archive](https://github.com/nmrugg/stockfish.js/archive/refs/tags/v19.0.1.zip). GPLv3 text in vendor/Stockfish-LICENSE.txt.
- [chess.js 1.4.0](https://github.com/jhlywa/chess.js/tree/v1.4.0), Jeff Hlywa, BSD-2-Clause. See vendor/Chess-LICENSE.txt.
- [Cburnett chess pieces via Lichess](https://github.com/lichess-org/lila/tree/master/public/piece/cburnett), by Colin M.L. Burnett. SVG originals in vendor/pieces.json with colors adjusted at display time. Used under the GPL option.
- [Lichess chess openings](https://github.com/lichess-org/chess-openings), CC0. The source tables are combined in data/openings.tsv.
- [Manrope](https://github.com/google/fonts/tree/main/ofl/manrope), The Manrope Project Authors, SIL Open Font License. See vendor/Manrope-OFL.txt.
- The sample uses the [historical game score](https://www.chess.com/article/view/game-of-the-century-chess) for the 1956 Rosenwald Trophy. Evaluations are computed with the included engine.
