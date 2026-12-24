[![Tempo — Chess analysis in your browser. See Fischer’s brilliant 17...Be6 against Byrne.](tempo-banner.svg)](https://masoudkarimi4.github.io/Tempo/)

**[Open Tempo](https://masoudkarimi4.github.io/Tempo/)** · [Import a game](#first-review) · [How grading works](#how-the-review-works) · [Run locally](#run-build-and-test-the-source)

Review completed chess games with Stockfish 19 Lite. Compare your moves with engine recommendations, step through alternative lines and export an annotated PGN. See the [development roadmap](ROADMAP.md) for planned features.

Open **Tempo.html** in a current desktop browser. The complete chess review app is in that one file. There is no installation, account or API key. Use the optional Node server below if your browser limits local storage or archive requests for downloaded files.

Use the speaker button or **M** to toggle move sounds, including distinct effects for captures and castling. Tempo saves this preference in your browser.

Step through the game or an engine line to see each piece move. Disable **Animate pieces** in Settings for instant moves. Tempo also respects your device’s reduced motion preference. On a phone, swipe left across the board for the next move or right to go back. The playback controls stay at the bottom in portrait mode.

The engine loads from memory. If the background worker fails to start or stops responding, Tempo automatically resumes the review in **Compatibility** mode. This runs the same Stockfish engine in the page with a 750 ms limit for each position, so deep searches may finish at lower depth. The board can briefly pause during a search. You can keep the file offline for pasted games and file imports.

## Puzzles

Open **Puzzles** for 999 rated positions from real games. The opponent’s setup move is highlighted and the board faces the side you play. Drag a piece or tap two squares. Tempo plays the defense automatically. Keep going until you finish the line.

- Choose **Mixed themes** to hide the tactic, or practice forks, sacrifices, checkmates, defense and other themes. The difficulty filter uses the published puzzle rating. Changing a filter starts a new puzzle.
- **Hint** identifies the piece. **More help** shows its move. On a legal miss, local Stockfish suggests an opponent reply. **Solution** reveals the line. Select a move to inspect its purpose. Tempo checks the published continuation and accepts alternative immediate checkmates. It can miss equivalent non-mating lines.
- **From my games** looks for a missed win in completed reviews. When a saved Chess.com username matches a player, Tempo focuses on that player. Otherwise it looks at both colors. Stockfish rechecks promising positions at depth 12 before presenting a one-move challenge. Some games have no clear candidates.
- **History** stores the last 20 attempts in this browser, including skips, reveals and assisted solves. Select a result to retry it. Random draws avoid these positions when possible and rotate through older attempts in small pools. Personal exercises include the position and player names. Clear site data to remove local puzzle history.

## First review

The first screen opens at 17...Be6 in Donald Byrne vs Bobby Fischer, New York, 1956. Try **Show line** to see why Stockfish recommends 18.Qxc3. Switch to **Alternative** to compare the other candidate. **Back to game** returns to the played move. Go forward one step to see how accepting the queen changed the evaluation.

Use **Import game** to choose any of these inputs.

- Paste a full PGN or moves such as `1.e4 e5 2.Nf3 Nc6`. Long coordinate notation such as `e2e4 e7e5 g1f3` also works.
- Drop a PGN or plain text file into **Upload file**. If a collection includes more than one game, choose one to analyze.
- Select **Chess.com** and search by public username. The most recent available month opens first. Select a different month or filter by opponent or game ID. Chess.com archives can lag behind completed games. If access fails, use Chess.com's Share menu to download the game as PGN and import the file instead.

Tempo analyzes standard chess. It reads the main line, including PGN starting positions, castling, promotion, en passant, and clock annotations. It ignores side variations in the source. Use it for completed games and personal study.

## Explore the game

On the puzzle and review boards, hold the right mouse button and drag to draw an orange arrow. Draw the same arrow again to erase it. Right-click to circle one square, click another with the right button to move the circle, or right-click it again to remove it. Left-click anywhere on the board to clear the markings. Flipping the board keeps them aligned with their squares.

Drag a piece or tap it and then its destination to try a move from the recorded game or an engine line. Dots mark legal moves and rings mark captures. On touchscreens, start a navigation swipe on an empty square. For keyboard input, focus the board, press Enter and type the two squares, such as **a3c3**.

**Your variation** is a temporary practice line. Stockfish grades the move, compares the evaluation before and after it from White’s perspective, and suggests a reply. Interactive searches use depth 8 in Quick and up to 11 otherwise to keep feedback fast. Deeper game reviews can give different evaluations.

- **Play reply** adds the engine’s response. **Try instead** replaces your last move with its suggestion.
- **Undo** steps back. Select any move in the variation to revisit it. Playing a different move replaces the continuation.
- **Back to game** or **Esc** leaves the variation. The game chart, accuracy, saved history and PGN export always use the recorded moves.

In timed games, **Moves** shows when each move happened and the player's remaining clock. Select a move to see the time spent on it. For example, **At ≈5.8s · ≈2.5s spent · 00:58.1 left** means the move ended about 5.8 seconds into play. Times of a minute or longer use minutes and seconds.

Tempo reads PGN clock readings (`[%clk]`) and elapsed move times (`[%emt]`) when provided. The **≈** symbol marks an estimate from a player's clock change plus the increment. Game time adds both players' move times, so pauses, clock rounding and lag adjustments can differ from real time. A missing duration breaks the running total. Unsupported time controls still show recorded values, and games without timing keep the original layout. Annotated exports preserve recorded times only.

The chart shows the evaluation after each move, capped at ±5 pawns for display. Select a move on the chart or in the list. Scores are from White's perspective. A positive score favors White, a negative score favors Black and M denotes a forced mate. The vertical bar follows board orientation. Its number is the magnitude for the favored side.

**Board arrows are off by default.** Press **A** or use the arrow button below the board to turn them on or off. Tempo remembers your choice.

The **green arrow** shows what Stockfish recommended for the turn you just reviewed. The played move stays on the board. For example, step forward to 18.Bxb6 in the sample game. The highlighted squares show the bishop move and the arrow runs from a3 to c3 for 18.Qxc3.

Use **Settings → Board arrow** to switch to a **blue arrow** for the best reply or choose **Off**. If you previously enabled reply arrows, Tempo keeps that setting.

**Best move** explores an alternative to the move just played. **Best reply** and **Show line** continue from the position now on the board. Both offer up to two engine lines. Within a line the navigation controls step through the variation and the evaluation is the score at its root. When enabled, the arrow marks the next move of that variation.

**Key moments** collects big errors, missed opportunities and exceptional moves. **Summary** shows the largest loss, grade counts and both accuracy estimates. The numbers change as Stockfish works. Wait for the depth indicator to replace the position count before exporting an annotated PGN from the three-dot menu. This creates a new annotated main line. Keep the original file if you want its existing commentary or variations.

| Key | Action |
| --- | --- |
| Left or right | Move backward or forward |
| Home or End | First or last position |
| Space | Play or pause with focus outside buttons |
| F | Flip board |
| A | Hide or restore the board arrow |
| M | Toggle move sounds |
| Escape | Leave the variation or close a dialog |

## How the review works

**Great** highlights a critical defense or breakthrough that clearly beats the second engine choice. **Brilliant** requires a sound material offer worth at least two points after accounting for captures and a short sequence of legal recaptures. The opponent can decline the offer. Both grades require distinct alternatives and exclude book moves, routine recaptures and game-ending moves.

In Quick and Balanced worker reviews, Tempo checks up to six candidates again at two extra plies, prioritizing sacrifices. The final grades use the deeper results when available. The in-page fallback skips this extra pass.

Stockfish 19 Lite runs with one worker and a 32 MiB hash table. Searches use MultiPV 2 and preserve the move history. The small neural network fits in the standalone file. The full build has greater playing strength and much higher storage requirements. Depth 11 is the default. Depth 8 is faster. Depth 15 or 18 is useful when a tactical verdict matters. The example was evaluated at depth 15. Results can change with depth and search history.

Tempo's grades are independent estimates. It uses the bands in [Chess.com's classification overview](https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc). The engine scores are converted to an expected result using an approximate logistic curve. The slope varies with rating and uses 1500 when none is available. A top engine move costs zero. Losses below 2, 5, 10 and 20 percentage points correspond to Excellent, Good, Inaccuracy and Mistake. A larger loss is a Blunder. Critical gaps between candidates, legal material offers, missed winning opportunities and known book positions can override these labels. See src/review.mjs for exact conditions. The accuracy score averages a normalized exponential penalty over each player's moves. These estimates are not official Chess.com Game Review or CAPS scores.

The explanations use legal moves, attacks, pins, possible recaptures and the engine variations. They describe concrete features and can miss long-term positional ideas. A sacrifice label is a heuristic. Compare the lines and repeat at higher depth to check a critical position.

No pasted game or uploaded file is sent to an analysis service. The public archive feature makes requests to [Chess.com's PubAPI](https://support.chess.com/en/articles/9650547-what-is-the-pubapi-and-how-do-i-use-it) with the requested username and archive month. The browser retains preferences and up to 20 finished reviews locally, subject to storage limits. Clear a review under **My games** or clear site data to remove all stored preferences and games.

## Run, build and test the source

Node.js 20 or newer is sufficient. The package has no install step. Run these commands inside the extracted project folder.

- `npm start` serves the app at [http://127.0.0.1:4391](http://127.0.0.1:4391) with a loopback-only relay for the two public archive endpoints. Stop with Ctrl+C. This mode uses a separate browser storage origin from the downloaded file.
- `npm test` rebuilds Tempo.html and runs the Node tests. The distribution tests run the bundled browser engine code with an in-memory DOM adapter and mock archive data. They do not test visual layout or live external service availability.
- `npm run build` regenerates the standalone HTML and the static hosting output in `docs/index.html`. GitHub Pages uses the `/docs` directory on `main`. Commit the rebuilt files with each update. No server, secrets or environment variables are needed for static hosting.
- `npm run refresh-data` optionally recalculates the opening index and example analysis. Run the build afterwards. This is slower than building from the supplied data.

Source modules under src hold the rules adapter, engine transport, grading and explanations, interface and styles. The build script inlines all resources. It checks the two engine release files against the upstream SHA-256 digests.

## Third-party credits and corresponding source

- [Lichess open puzzle database](https://database.lichess.org/#puzzles), CC0, via [aKevinM’s 999-row sample](https://github.com/aKevinM/Lichess-Puzzles-Analysis/blob/main/lichess_db_puzzle_sample.csv) (Git blob `a02d7a2602f9f492c7134593350e038e2c64b11c`). The compact pack retains puzzle IDs, starting positions, moves, ratings, themes and game links. Mate-in-one tags were filled from the final board where missing.

- The four board sounds are existing, unmodified WAV effects from [chessvault-app/chess-sounds-gen](https://github.com/chessvault-app/chess-sounds-gen/tree/main/out/wav), GPL-3.0-or-later. The original move-self, move-opponent, capture and castle samples are base64 encoded in vendor/board-sounds.json. See vendor/Stockfish-LICENSE.txt for the GPL v3 text.

- [Stockfish.js v19.0.1](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.1), by Nathan Rugg, the Stockfish developers and contributors. The unmodified stockfish-19-lite-single.js and .wasm release files include the small network by Chris Bao. [Exact corresponding source and build instructions](https://github.com/nmrugg/stockfish.js/tree/v19.0.1). [Source archive](https://github.com/nmrugg/stockfish.js/archive/refs/tags/v19.0.1.zip). GPLv3 text in vendor/Stockfish-LICENSE.txt.
- [chess.js 1.4.0](https://github.com/jhlywa/chess.js/tree/v1.4.0), Jeff Hlywa, BSD-2-Clause. See vendor/Chess-LICENSE.txt.
- [Cburnett chess pieces via Lichess](https://github.com/lichess-org/lila/tree/master/public/piece/cburnett), by Colin M.L. Burnett. SVG originals in vendor/pieces.json with colors adjusted at display time. Used under the GPL option.
- [Lichess chess openings](https://github.com/lichess-org/chess-openings), CC0. The source tables are combined in data/openings.tsv.
- [Manrope](https://github.com/google/fonts/tree/main/ofl/manrope), The Manrope Project Authors, SIL Open Font License. See vendor/Manrope-OFL.txt.
- The sample uses the [historical game score](https://www.chess.com/article/view/game-of-the-century-chess) for the 1956 Rosenwald Trophy. Evaluations are computed with the included engine.
