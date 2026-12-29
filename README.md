[![Tempo — Chess analysis in your browser. See Fischer’s brilliant 17...Be6 against Byrne.](tempo-banner.svg)](https://masoudkarimi4.github.io/Tempo/)

# Tempo

**[Open Tempo](https://masoudkarimi4.github.io/Tempo/)** · [Review a game](#first-review) · [Practice puzzles](#puzzles) · [Board controls](#board-controls) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md)

Review a finished game, try the move you wish you’d played, then practice missed wins from your own games. Stockfish 19 Lite runs in your browser. No account or API key is required.

## What's new in v1.8.2

- **Practice 20,000 puzzles.** Each rating band has 5,000 positions. Older attempts still open from History.
- **Look back mid-puzzle.** Use the arrows under the board to replay the setup and earlier moves. Choose **Return to puzzle** to continue with your first-try status intact.
- **See the rating at a glance.** The source appears above the larger puzzle rating.

## Quick start

| What you want to do | Where to start |
| --- | --- |
| Find the turning point | Open **Analysis → Key moments** and compare the played move with **Best move**. |
| Test a different plan | Drag a piece on the review board, then choose **Play reply** to see how Stockfish responds. |
| Solve a tactic | Open **Puzzles** for 20,000 rated positions from real Lichess games. |
| Practice your own missed wins | Finish a review, then choose **Puzzles → From my games**. |
| Revisit a game | Open **My games** for the last 20 completed reviews in this browser. |

**Offline use.** Save [Tempo.html](Tempo.html) using GitHub’s **Download raw file** button and open it in a current desktop browser. Stockfish 19 Lite, the board and the puzzle collection are bundled together. Chess.com archive searches need an internet connection. If your browser restricts local files, [run the local server](#run-build-and-test-the-source).

## First review

The first screen opens at 17...Be6 in Donald Byrne vs Bobby Fischer, New York, 1956. Try **Show line** to see why Stockfish recommends 18.Qxc3. Switch to **Alternative** to compare the other candidate. **Back to game** returns to the played move. Go forward one step to see how accepting the queen changed the evaluation.

Use **Import game** to choose any of these inputs.

- Paste a full PGN or moves such as `1.e4 e5 2.Nf3 Nc6`. Long coordinate notation such as `e2e4 e7e5 g1f3` also works.
- Drop a PGN or plain text file into **Upload file**. If a collection includes more than one game, choose one to analyze.
- Select **Chess.com** and search by public username. The most recent available month opens first. Select a different month or filter by opponent or game ID. Chess.com archives can lag behind completed games. If access fails, use Chess.com's Share menu to download the game as PGN and import the file instead.

Tempo analyzes standard chess. It reads the main line, including PGN starting positions, castling, promotion, en passant, and clock annotations. It ignores side variations in the source. Use it for completed games and personal study.

### Read the evaluation

The chart shows the evaluation after each move, capped at ±5 pawns for display. Select a move on the chart or in the list. Scores are from White's perspective. A positive score favors White, a negative score favors Black and M denotes a forced mate. The vertical bar follows board orientation. Its number is the magnitude for the favored side.

**Best move** explores an alternative to the move just played. **Best reply** and **Show line** continue from the position now on the board. Both offer up to two engine lines. Within a line the navigation controls step through the variation and the evaluation is the score at its root. When enabled, the arrow marks the next move of that variation.

**Key moments** collects big errors, missed opportunities and exceptional moves. **Summary** shows the largest loss, grade counts and both accuracy estimates. The numbers change as Stockfish works. Wait for the depth indicator to replace the position count before exporting an annotated PGN from the three-dot menu. This creates a new annotated main line. Keep the original file if you want its existing commentary or variations.

### Game Rating

After analysis finishes, **Summary** shows estimated Elo for each side below Accuracy. Select **Game Rating** for details. This is a single-game estimate, separate from the player’s account rating and from engine strength.

Tempo uses a heuristic scale for move quality, excluding book moves and positions without two engine lines. Routine moves in nearly decided positions get a quarter of the usual weight. A minimum of five weighted decisions is required. The estimate blends the resulting score with the player's PGN rating (weighted like 18 decisions) and rounds to 50 points. Without a PGN rating, the estimate relies on move quality alone. The scale is uncalibrated and may differ substantially from [Chess.com’s Game Rating](https://support.chess.com/en/articles/10773754-how-is-game-rating-calculated-in-game-review).

### Read the clock

In timed games, **Moves** shows when each move happened and the player's remaining clock. Select a move to see the time spent on it. For example, **At ≈5.8s · ≈2.5s spent · 00:58.1 left** means the move ended about 5.8 seconds into play. Times of a minute or longer use minutes and seconds.

Tempo reads PGN clock readings (`[%clk]`) and elapsed move times (`[%emt]`) when provided. The **≈** symbol marks an estimate from a player's clock change plus the increment. Game time adds both players' move times, so pauses, clock rounding and lag adjustments can differ from real time. A missing duration breaks the running total. Unsupported time controls still show recorded values, and games without timing keep the original layout. Annotated exports preserve recorded times only.

## Puzzles

**Puzzle rating.** The number above the puzzle comes from the named source. Tempo prefers a matched Chess.com puzzle rating when available. All 20,000 current puzzles use their published Lichess ratings. The difficulty filter and History follow the displayed rating. Exercises from your games are unrated.

**Start with a mixed set.** Leave **Mixed themes** selected to practice spotting the tactic yourself. For a focused session, pick a theme such as Fork, Sacrifice, Mate in 2, Quiet move or Defense. Filter by puzzle rating (under 1000, 1000–1399, 1400–1799 or 1800+). Changing a filter starts a new puzzle.

1. Watch the opponent's move. The board faces your side. With animations disabled or reduced motion enabled, the position appears immediately with the move highlighted.
2. Drag a piece or tap its starting square and destination. Tempo plays the defense automatically. If you miss, both squares turn red and a white × marks your move. Stockfish suggests a reply. Choose **Retry** to take back just the missed move.
3. Use **Hint** to identify the piece or **More help** to see its move. **Solution** reveals the continuation. Select a move in the finished line to inspect it.
4. After finishing, choose **Retry** to replay from the start or **Next puzzle** to move on. Random selection avoids recent positions when possible and brings back older ones first in small sets.

**Look back during a puzzle.** Use the arrows below the board or the ← and → keys to step through moves you have already seen, including the opponent’s setup. Select **Setup** to revisit the first decision. Earlier positions are read-only. Choose **Return to puzzle** or press **End** to resume. Looking back keeps your first-try status, hints and misses.

**History** keeps the last 20 attempts in this browser, separately from your game reviews. A miss is saved immediately. Finishing after one or more retries updates the same entry to **Solved on retry** and keeps the miss count. Only unassisted first-try solves count toward your streak. Replaying a puzzle from History leaves the original result intact.

The bundled puzzles follow their published solutions. Tempo also accepts other immediate checkmates. An equally strong non-mating continuation may still be marked as a miss.

### From my games

Tempo looks for missed wins in completed reviews. If your saved Chess.com username matches a player, it focuses on your moves. Otherwise it checks both sides. Stockfish checks promising positions again at depth 12 and turns a clear opportunity into a **one-move exercise**. Some games have no qualifying position.

## Board controls

### Draw on the board

Use these mouse controls in reviews, practice lines and puzzles. Drawing leaves the position and puzzle attempt unchanged.

| Gesture | Result |
| --- | --- |
| Hold the right button and drag between squares | Draw an orange arrow. Knight moves use an L-shaped arrow. |
| Repeat the same drag | Erase that arrow and keep the others. |
| Right-click a square | Circle it. Right-click elsewhere to move the single circle, or right-click it again to remove it. |
| Left-click the board | Clear all drawings. The same click can select a piece. |
| Flip the board | Keep the drawings attached to their squares. |

### Engine arrows

**Engine arrows are off by default.** Press **A** or use the arrow button below the board to turn them on or off. Tempo remembers your choice.

The **green arrow** shows what Stockfish recommended for the turn you just reviewed. The played move stays on the board. For example, step forward to 18.Bxb6 in the sample game. The highlighted squares show the bishop move and the arrow runs from a3 to c3 for 18.Qxc3.

Use **Settings → Board → Board arrow** to switch to a **blue arrow** for the best reply or choose **Off**. If you previously enabled reply arrows, Tempo keeps that setting.

### Try a different move

Drag a piece or tap it and then its destination to try a move from the recorded game or an engine line. Dots mark legal moves and rings mark captures. On touchscreens, start a navigation swipe on an empty square. For keyboard input, focus the board, press Enter and type the two squares, such as **a3c3**.

**Your variation** is a temporary practice line. Stockfish grades the move, compares the evaluation before and after it from White’s perspective, and suggests a reply. Interactive searches use depth 8 in Fast and up to 11 otherwise to keep feedback fast. Deeper game reviews can give different evaluations.

- **Play reply** adds the engine’s response. **Try instead** replaces your last move with its suggestion.
- **Undo** steps back. Select any move in the variation to revisit it. Playing a different move replaces the continuation.
- **Back to game** or **Esc** leaves the variation. The game chart, accuracy, saved history and PGN export always use the recorded moves.

### Playback and shortcuts

Use the speaker button or **M** to toggle move sounds, including distinct effects for captures and castling. Tempo saves this preference in your browser.

Step through the game or an engine line to see each piece move. Disable **Animate pieces** in Settings for instant moves. Tempo also respects your device’s reduced motion preference. On a phone, swipe left across the board for the next move or right to go back. The playback controls stay at the bottom in portrait mode.

| Key | Action |
| --- | --- |
| Left or right | Move backward or forward |
| Home or End | First or last position |
| Space | Play or pause with focus outside buttons |
| F | Flip board |
| A | Hide or restore the engine arrow |
| M | Toggle move sounds |
| Escape | Leave the variation or close a dialog |

## How the review works

**Great** highlights a critical defense or breakthrough that clearly beats the second engine choice. **Brilliant** requires a sound material offer worth at least two points after accounting for captures and a short sequence of legal recaptures. The opponent can decline the offer. Both grades require distinct alternatives and exclude book moves, routine recaptures and game-ending moves.

In Fast and Standard worker reviews, Tempo checks up to six candidates again at two extra plies, prioritizing sacrifices. The final grades use the deeper results when available. The in-page fallback skips this extra pass.

Stockfish 19 Lite runs with one worker and a 32 MiB hash table. Searches use MultiPV 2 and preserve the move history. The small neural network fits in the standalone file. The full build has greater playing strength and much higher storage requirements. New profiles use Fast (depth 8). Standard (11), Deep (15) and Maximum (18) search further. Existing saved depths are preserved. The example was evaluated at depth 15. Results can change with depth and search history.

Tempo's grades are independent estimates. It uses the bands in [Chess.com's classification overview](https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc). The engine scores are converted to an expected result using an approximate logistic curve. The slope varies with rating and uses 1500 when none is available. A top engine move costs zero. Losses below 2, 5, 10 and 20 percentage points correspond to Excellent, Good, Inaccuracy and Mistake. A larger loss is a Blunder. Critical gaps between candidates, legal material offers, missed winning opportunities and known book positions can override these labels. See src/review.mjs for exact conditions. The accuracy score averages a normalized exponential penalty over each player's moves. These estimates are not official Chess.com Game Review or CAPS scores.

The explanations use legal moves, attacks, pins, possible recaptures and the engine variations. They describe concrete features and can miss long-term positional ideas. A sacrifice label is a heuristic. Compare the lines and repeat at higher depth to check a critical position.

### Engine settings

**Settings → Engine** separates game review from analysis of moves you play on the board. Each defaults to Stockfish 19 Lite (1.85 MB bundled). Stockfish 19 Full (99.2 MB on first use) is optional in either section. Sizes refer to the WebAssembly files including their networks. **Engine Off** disables evaluation of your variations while preserving legal moves, undo and the recorded review. Puzzle feedback still uses Lite.

Torch Human, Torch 4 and Torch 4 Lite are shown for comparison only. Tempo has no Torch runtime. The listed Torch sizes refer to Chess.com downloads. The Elo references beside each depth are Chess.com Torch Human preset labels, not measured ratings for Tempo’s Stockfish builds.

### Compatibility mode

**Optional Stockfish 19 Full.** Choose **Settings → Engine → Game review → Stockfish 19 → Save & reanalyze** for the larger neural network. **Save for later** keeps the current review. Full needs a browser worker. The hosted page and standalone file download about 99 MB from UNPKG on first use. The download contains no game data. Tempo checks the file against a pinned SHA-256 hash before starting the engine.

The engine status shows download progress, verification and the number of positions analyzed. If the connection stalls, choose **Try again** or **Use Lite for this game**. The second option keeps Full as your preference for later games. Variations use the separate Analysis setting. Saved reviews and the sample keep their original scores until reanalyzed. Puzzle checks use Lite. Lite works offline on low-memory devices.

Lite loads from memory. If the background worker fails to start or stops responding, Tempo automatically resumes the review in **Compatibility** mode. This runs the same Stockfish engine in the page with a 750 ms limit for each position, so deep searches may finish at lower depth. The board can briefly pause during a search. You can keep the file offline for pasted games and file imports.

## Privacy and storage

No pasted game or uploaded file is sent to an analysis service. The public archive feature makes requests to [Chess.com's PubAPI](https://support.chess.com/en/articles/9650547-what-is-the-pubapi-and-how-do-i-use-it) with the requested username and archive month. The browser retains preferences and up to 20 finished reviews locally, subject to storage limits. Clear a review under **My games** or clear site data to remove all stored preferences and games.

Personal puzzle history can include positions and player names. Clearing site data also clears your puzzle history. The hosted app, local server and downloaded file use separate browser storage. Open the same copy in the same browser to find your history.

## Development

The [roadmap](ROADMAP.md) covers proposed features. For each release, add a short entry at the top of the [changelog](CHANGELOG.md) describing what changed for players. Next up is **Retry from Key moments** in game reviews, so you can replay a mistake from your own game before seeing the engine’s answer.

## Run, build and test the source

Node.js 20 or newer is sufficient. The package has no install step. Run these commands inside the extracted project folder.

- `npm start` serves the app at [http://127.0.0.1:4391](http://127.0.0.1:4391) with a loopback-only relay for the two public archive endpoints. Stop with Ctrl+C. This mode uses a separate browser storage origin from the downloaded file.
- For offline Full reviews with `npm start`, save [the pinned Stockfish 19 Full engine](https://unpkg.com/stockfish@19.0.2/bin/stockfish-19-single.wasm) as `vendor/stockfish-19-single.wasm` and reload the page. Settings will show “Full is available locally.” Tempo checks the file before use and tries UNPKG if the local file is missing or invalid. Git ignores this optional file.
- `npm test` rebuilds Tempo.html and runs the Node tests. The distribution tests run the bundled browser engine code with an in-memory DOM adapter and mock archive data. The Full engine test uses the optional local file or the file specified by `TEMPO_FULL_WASM`. It skips when neither is available. The tests do not check visual layout or live external service availability.
- `npm run build` regenerates the standalone HTML and the static hosting output in `docs/index.html`. GitHub Pages uses the `/docs` directory on `main`. Commit the rebuilt files with each update. No server, secrets or environment variables are needed for static hosting.
- `npm run refresh-data` optionally recalculates the opening index and example analysis. Run the build afterwards. This is slower than building from the supplied data.

Source modules under src hold the rules adapter, engine transport, grading and explanations, interface and styles. The build script inlines all resources. It checks the two engine release files against the upstream SHA-256 digests.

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
