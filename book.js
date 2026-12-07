const OpeningBook = (() => {
  const BOOK = {
    // White move 1
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq": ["e4", "d4", "c4", "Nf3"],
    // Black replies to 1. e4
    "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq": ["e5", "c5", "e6", "c6"],
    // White after 1. e4 e5
    "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq": ["Nf3", "Nc3", "Bc4"],
    // Black after 1. e4 e5 2. Nf3
    "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq": ["Nc6", "Nf6"],
    // White after 1. e4 c5 (Sicilian)
    "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq": ["Nf3", "Nc3", "c3"],
    // Black after 1. e4 c5 2. Nf3
    "rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq": ["d6", "e6", "Nc6"],
    // Black replies to 1. d4
    "rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq": ["d5", "Nf6", "e6"],
    // Black after 1. d4 d5 2. c4 (Queen's Gambit)
    "rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq": ["e6", "c6", "dxc4"],
    // Black replies to 1. c4 / 1. Nf3
    "rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b KQkq": ["e5", "Nf6", "c5"],
    "rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq": ["d5", "Nf6", "c5"]
  };

  function getKey(fen) {
    if (!fen || typeof fen !== "string") return "";
    const parts = fen.trim().split(/\s+/);
    return `${parts[0] || ""} ${parts[1] || "w"} ${parts[2] || "-"}`;
  }

  function lookupMove(gameInstance) {
    if (!gameInstance || typeof gameInstance.fen !== "function") return null;
    const moves = BOOK[getKey(gameInstance.fen())];
    if (!moves || moves.length === 0) return null;

    const legal = gameInstance.moves({ verbose: true });
    const candidates = moves
      .map((san) => legal.find((m) => m.san === san))
      .filter(Boolean);

    if (candidates.length === 0) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  return { lookupMove };
})();
