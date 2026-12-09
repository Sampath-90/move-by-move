# Move by Move

A mobile-first review page for chess.com games. Enter your chess.com username once; the page checks for new games every minute while it is open, opens your newest game and has Stockfish grade every move (best, excellent, good, inaccuracy, mistake, blunder) with a plain-language explanation and the better line.

- Only the 5 most recent analysed games are kept, in the browser's local storage.
- Engine: Stockfish 10 (stockfish.js, GPLv3), loaded from jsDelivr. Move logic: chess.js. Pieces: Cburnett (CC BY-SA 3.0) via cm-chessboard.
- Games come from the chess.com Published-Data API, which can take a few minutes to publish a finished game.

Not affiliated with chess.com.
