# Tempo roadmap

[Open Tempo](https://masoudkarimi4.github.io/Tempo/) · [User guide](README.md) · [Puzzle controls](README.md#puzzles) · [Changelog](CHANGELOG.md)

**Next up · Retry from Key moments.** A player should be able to revisit a mistake, try a better move and see why it works without losing their place in the review.

Tempo is at **v1.9**. Later versions are proposed milestones. The order favors features that work with a single game first. Trends and personalized training need a longer history of games and attempts.

## Available in v1.9

- [x] Show an estimated Game Rating for each player in Summary when enough moves are available.
- [x] Choose separate review and analysis engines, turn off variation feedback and see engine sizes and strength presets.
- [x] Step through earlier puzzle moves and return to the current attempt without losing first-try credit.
- [x] Show the rating source above the score and use the same rating in filters and History.
- [x] Animate the opponent’s setup move when a puzzle opens. Respect the animation setting and reduced motion preference.
- [x] Keep a missed move on the board with red squares and a white ×. **Retry** restores the position just before the mistake.
- [x] Save the first miss immediately. Track first-try solves, assisted solves and retries separately. Keep the miss count after a successful retry.
- [x] Show Stockfish Full download progress, verify the engine before use and offer Lite for the current game after a failed load. Support an optional local Full engine.
- [x] Choose Stockfish 19 Full for reviews and variations. Stockfish 19 Lite remains the offline default.
- [x] Import PGN files, pasted moves and completed Chess.com games. Remember the last username.
- [x] Review with local Stockfish, move grades, badges, explanations, engine lines and extra checks for selected Great and Brilliant candidates.
- [x] Animate moves, show clock data when available, flip the board and toggle best-move or best-reply arrows.
- [x] Draw multiple arrows and one circle in reviews, variations and puzzles.
- [x] Play legal variations by drag, tap or keyboard and get a Stockfish assessment and reply.
- [x] Save 20 completed reviews locally and export annotated PGNs.
- [x] Practice 20,000 real-game puzzles with randomized draws, theme and rating filters, hints and a separate 20-attempt history.
- [x] Generate one-move exercises from missed wins in completed reviews.

## Next · Retry mistakes in game reviews

- [ ] Add **Retry** to a single entry in **Key moments**. Rewind one move and hide the original move, next moves, grades, engine arrows, chart and evaluation.
- [ ] Reuse puzzle hints and legal moves. Accept immediate mates and recheck close alternatives at the same depth before marking a miss.
- [ ] After the attempt, compare the played move, the retry and the best line against the opponent’s strongest reply. Restore the review and arrow preference on exit.

**Release check** — Retry 18.Bxb6 in the Byrne–Fischer sample on desktop and phone. Play 18.Qxc3, inspect the reply and return to move 18 with the original PGN, grades and clocks intact.

## Planned · Puzzle practice

- [ ] Add a **Practice mistakes** queue from the last 20 attempts using the saved miss counts and outcomes.
- [ ] Offer a five-puzzle session with a recap by theme. Allow an early finish and handle small filtered sets without immediate repeats.
- [ ] Add a touch drawing mode with a visible exit and clear button so drawing never competes with normal piece movement.

**Release check** — Solve one puzzle, reveal another and skip a third. Reload and practice the missed positions without changing the original results. Verify touch drawing and piece movement independently.

## v2.0 · Deeper game review

- [ ] Show the opponent’s threat with an optional arrow and a short playable line. Explain which move prevents it.
- [ ] Spend more search time on unstable positions and close alternatives. Cache by engine version, position history and search settings.
- [ ] Test grading against sound sacrifices, routine recaptures, forced moves and positions with several good choices. Flag uncertain verdicts when deeper analysis changes the result.
- [ ] Let players bookmark a position with a note and a variation for later study.

**Release check** — On a fixed set of annotated positions, compare grades at multiple depths, replay each claimed threat and confirm the recorded game stays unchanged.

## v2.1 · Game library and dashboard

Build these in order so interrupted imports and missing clock data do not distort the charts.

1. **Storage** — Migrate reviews, bookmarks and puzzle attempts to IndexedDB. Verify the migration before removing old records. Add backup, restore and deletion controls.
2. **Import** — Add opt-in Chess.com refresh on launch, a manual refresh button and the last successful sync time. Revisit the latest archive for delayed games, deduplicate by ID and keep PGN import available.
3. **Analysis queue** — Support bulk analysis with pause, resume and cancel. Prioritize the open game and limit background work on mobile.
4. **Dashboard** — Chart accuracy by time control and opening results by color. Show sample counts. For bullet, compare mistakes with under ten seconds remaining against earlier moves. Exclude missing clocks. Make each chart open the games behind it.

**Release check** — Import the same archive twice, interrupt analysis, reload and restore a backup. Each game appears once. Chart totals match the eligible games.

## v2.2 · Personal training

- [ ] Extend personal puzzles to multi-move lines. Validate defenses and equivalent solutions with Stockfish and link every exercise to its source position.
- [ ] Tag recurring patterns such as forks, back-rank threats and overloaded defenders. Schedule missed exercises for spaced repetition.
- [ ] Build a five-minute session from due puzzles and a recurring opening mistake. Fill gaps with fresh themed puzzles when history is sparse.
- [ ] Add an opening trainer and **Play from here** against Stockfish from any reviewed position.

**Release check** — Complete a session, reopen it the next day and check the due list. Report repeat success separately from performance on unseen puzzles.

## v3.0 · Optional coaching

- [ ] Start with a weekly plan based on recurring mistakes. Show the sample size, supporting positions and one exercise for each recommendation.
- [ ] Add a position-aware assistant whose tactical claims link to legal, replayable engine lines.
- [ ] Compare human-aware grading and weakness predictions with simple statistics on held-out games. Keep the engine evaluation visible.
- [ ] Offer accounts and cross-device sync separately. Require opt-in before sending games to external services and keep local review and practice available offline.

**Release check** — Trace each recommendation back to a game and replay the supporting line. Declining cloud features must leave local study and export available.
