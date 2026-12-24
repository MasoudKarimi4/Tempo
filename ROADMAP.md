# Tempo roadmap

The next milestone is a retry mode that hides the solution while you replay a critical position.

## v1.7 baseline

- [x] Import PGN, pasted moves and completed games from public Chess.com archives. Remember the last username.
- [x] Review locally with Stockfish, move grades, on-board badges, explanations and engine lines.
- [x] Animate pieces, show move times when available and toggle the best move or best reply arrow.
- [x] Save the last 20 reviews in this browser and export annotated PGNs.
- [x] Practice 999 real-game puzzles with randomized draws, theme and rating filters, hints and a separate 20-attempt history.
- [x] Generate single-move exercises from missed winning chances in reviewed games with Stockfish.
- [x] Try legal moves by dragging or tapping, get a Stockfish grade and reply, and return to the recorded game.

## v2.0 · Interactive review

1. **Explore a position (complete).** Play a temporary variation from any game position or engine line. Returning to the game restores the same turn, orientation, clocks and evaluation.
2. **Retry mistakes.** Start one turn before a missed opportunity. Hide the answer, arrows, evaluation and future moves until the player tries a move or asks for a hint. Accept comparable engine choices. After the attempt, compare the two lines and restore the player's arrow preference.
3. **Explain the threat.** Add an optional threat arrow with the concrete continuation that justifies it. Show what the played move allowed and how the suggested move prevents it. Limit overlays to keep the board readable on phones.
4. **Improve grading and analysis.** Extend the existing deeper checks on key positions to unstable scores and close alternatives. Recheck sacrifices before assigning Brilliant and test Great moves against positions with several equally good choices. Cache by engine version, position and search settings.

**Release test** — On a phone and desktop, retry 18.Bxb6 in the sample, play 18.Qxc3, explore a reply and return to the original game without changing its PGN or move grades.

## v2.1 · Personal dashboard

1. Move reviews into IndexedDB, migrate saved games, and add export, import and delete controls.
2. Add opt-in sync when Tempo opens, manual refresh and a visible last-sync time. Deduplicate by game ID, revisit the latest archive for late results and retain PGN import as a fallback.
3. Queue bulk analysis with pause, resume and cancellation. Give the open review priority and limit work on mobile.
4. Chart accuracy, opening results by color and time usage by time control. Show sample counts and omit missing clocks from time-based statistics. For bullet, compare errors with under ten seconds left against earlier play.

**Release test** — Sync the same archive twice, interrupt analysis and reload. Each game appears once, analysis resumes, and the charts count only eligible games.

## v2.2 · Personalized training

- [ ] Extend personal exercises into multi-move lines and recognize more equivalent solutions.
- [ ] Tag tactical patterns, schedule missed puzzles for spaced repetition and track success on later attempts.
- [ ] Play against Stockfish from any reviewed position and rehearse opening deviations from personal games.

**New idea** — Offer a five-minute session with three due puzzles and one recurring opening mistake. Link every exercise back to its original game.

## v3.0 · Intelligent coaching

- [ ] Answer questions about a position using legal, engine-checked lines. Let players replay each claim.
- [ ] Build weekly plans around recurring, measurable weaknesses. Show supporting games, sample sizes and progress on unseen positions.
- [ ] Compare human-aware grading and ML predictions against simple statistics on held-out games before adopting them. Keep the objective engine evaluation visible.
- [ ] Make accounts and cloud sync optional. Keep local review usable offline and ask before sending games to any external coaching service.

**Release test** — Each coaching recommendation links to a position, a verifiable line and a practice task. Players can opt out of cloud features without losing local analysis.
