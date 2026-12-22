# Move by Move

A mobile-first review page for chess.com games. Enter your chess.com username once. Tap any piece to explore your own lines, and solve "find the better move" puzzles on your mistakes; the page checks for new games every minute while it is open, opens your newest game and has Stockfish grade every move (best, excellent, good, inaccuracy, mistake, blunder) with a plain-language explanation and the better line.

The Train tab (`train.js`) teaches 12 short opening lines with arrows, then from memory, and brings each one back after 1, 3, 7, 16 and 35 days as you get it right. A mixed drill hides which opening is coming. Mistakes from your saved games are listed there to solve again, and the Review tab shows where a game left your lines.

- Only the 5 most recent analysed games are kept, in the browser's local storage.
- Engine: Stockfish 19 lite NNUE, single-threaded (stockfish.js by Nathan Rugg and Chess.com, GPLv3), in `engine/` with its licence. Move logic: chess.js. Pieces: Cburnett (CC BY-SA 3.0) via cm-chessboard.
- Games come from the chess.com Published-Data API, which can take a few minutes to publish a finished game.

Not affiliated with chess.com.
