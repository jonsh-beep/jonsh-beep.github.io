Each file here default-exports `{ gameId: entry }`. A game appears in exactly one file.

    entry = {
      win:    [[zh, en], ...],                 // how a game ends, who wins, every tie-break, scoring
      items:  [[zhHeading, enHeading],         // optional group heading (2 strings)
               [zhName, enName, zhText, enText], ...],  // one thing in the game and exactly what it does
      hidden: [[zh, en], ...],                 // rules a player would not guess: time limits and what the
    }                                          // game does when they run out, ties, limits, edge cases

Write from the code (engine first), never from how the real-world game it resembles is played.
