const OpeningBook = (() => {
  const BOOK = {
    // Starting Position
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq": ["e4", "d4", "c4", "Nf3"],

    // === 1. e4 REPERTOIRE ===
    "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq": ["e5", "c5", "e6", "c6", "d5", "Nf6"],

    // Open Games (1. e4 e5)
    "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq": ["Nf3", "Bc4", "Nc3", "f4"],
    "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq": ["Nc6", "Nf6", "d6"],
    // Ruy Lopez & Italian
    "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq": ["Bb5", "Bc4", "d4", "Nc3"],
    "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq": ["a6", "Nf6", "Bc5"],
    "r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq": ["Ba4", "Bxc6"],
    "r1bqkbnr/1ppp1ppp/p1n5/4p3/B3P3/5N2/PPPP1PPP/RNBQK2R b KQkq": ["Nf6", "b5", "d6"],
    "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq": ["Bc5", "Nf6", "Be7"],
    "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq": ["c3", "O-O", "d3", "b4"],
    // Petrov's Defense
    "rnbqkb1r/pppp1ppp/5n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq": ["Nxe5", "d4"],
    // Scotch Game
    "r1bqkbnr/pppp1ppp/2n5/4p3/3PP3/5N2/PPP2PPP/RNBQKB1R b KQkq": ["exd4", "Nf6"],

    // Sicilian Defense (1. e4 c5)
    "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq": ["Nf3", "Nc3", "c3", "d4"],
    "rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq": ["d6", "Nc6", "e6", "g6"],
    "rnbqkbnr/pp2pppp/3p4/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq": ["d4", "Bb5+", "c3"],
    "rnbqkbnr/pp2pppp/3p4/2p5/3PP3/5N2/PPP2PPP/RNBQKB1R b KQkq": ["cxd4", "Nf6"],
    "rnbqkbnr/pp2pppp/3p4/8/3NP3/8/PPP2PPP/RNBQKB1R b KQkq": ["Nf6", "a6", "Nc6"],
    "rnbqkb1r/pp2pppp/3p1n2/8/3NP3/8/PPP2PPP/RNBQKB1R w KQkq": ["Nc3", "f3", "Bd3"],
    "rnbqkb1r/pp2pppp/3p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R b KQkq": ["a6", "g6", "e6", "Nc6"],

    // French Defense (1. e4 e6)
    "rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq": ["d4", "d3", "Nf3"],
    "rnbqkbnr/pppp1ppp/4p3/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq": ["d5", "c5"],
    "rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq": ["Nc3", "Nd2", "e5", "exd5"],

    // Caro-Kann Defense (1. e4 c6)
    "rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq": ["d4", "Nc3", "Nf3"],
    "rnbqkbnr/pp1ppppp/2p5/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq": ["d5", "g6"],
    "rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq": ["Nc3", "Nd2", "e5", "exd5"],

    // Scandinavian & Alekhine
    "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq": ["exd5", "Nc3"],
    "rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq": ["e5", "Nc3"],

    // === 1. d4 REPERTOIRE ===
    "rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq": ["d5", "Nf6", "e6", "f5"],

    // Queen's Gambit & London (1. d4 d5)
    "rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq": ["c4", "Nf3", "Bf4", "e3"],
    "rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq": ["e6", "c6", "dxc4", "Nf6"],
    "rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/8/PP2PPPP/RNBQKBNR w KQkq": ["Nc3", "Nf3", "cxd5"],
    "rnbqkbnr/pp2pppp/2p5/3p4/2PP4/8/PP2PPPP/RNBQKBNR w KQkq": ["Nf3", "Nc3", "cxd5"],

    // Indian Defenses (1. d4 Nf6)
    "rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w KQkq": ["c4", "Nf3", "Bf4", "Bg5"],
    "rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b KQkq": ["e6", "g6", "c5", "d6"],
    // Nimzo / Queen's Indian
    "rnbqkb1r/pppp1ppp/4pn2/8/2PP4/8/PP2PPPP/RNBQKBNR w KQkq": ["Nc3", "Nf3", "g3"],
    "rnbqkb1r/pppp1ppp/4pn2/8/2PP4/2N5/PP2PPPP/R1BQKBNR b KQkq": ["Bb4", "d5", "b6"],
    // King's Indian & Grunfeld
    "rnbqkb1r/pppppp1p/5np1/8/2PP4/8/PP2PPPP/RNBQKBNR w KQkq": ["Nc3", "Nf3", "g3"],
    "rnbqkb1r/pppppp1p/5np1/8/2PP4/2N5/PP2PPPP/R1BQKBNR b KQkq": ["Bg7", "d5"],

    // === FLANK OPENINGS (1. c4 / 1. Nf3) ===
    "rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b KQkq": ["e5", "Nf6", "c5", "e6", "c6"],
    "rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq": ["d5", "Nf6", "c5", "g6"]
  };

  function getKey(fen) {
    if (!fen || typeof fen !== "string") return "";
    const parts = fen.trim().split(/\s+/);
    return `${parts[0] || ""} ${parts[1] || "w"} ${parts[2] || "-"}`;
  }

  function lookupMove(gameInstance, styleKey = "solid") {
    if (!gameInstance || typeof gameInstance.fen !== "function") return null;
    const moves = BOOK[getKey(gameInstance.fen())];
    if (!moves || moves.length === 0) return null;

    const legal = gameInstance.moves({ verbose: true });
    const candidates = moves
      .map((san) => legal.find((m) => m.san === san))
      .filter(Boolean);

    if (candidates.length === 0) return null;

    // Higher-rated / grandmaster bots stick closer to top mainline theory;
    // tactical bots favor sharper replies like c5, Nf6, f4, Bb5.
    if (styleKey === "grandmaster" && candidates.length > 1) {
      return Math.random() < 0.7 ? candidates[0] : candidates[1];
    }
    if (styleKey === "tactical") {
      const sharp = candidates.filter((m) => ["c5", "Nf6", "f4", "Bb5", "d4", "g6"].includes(m.san));
      if (sharp.length > 0 && Math.random() < 0.75) {
        return sharp[Math.floor(Math.random() * sharp.length)];
      }
    }

    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  return { lookupMove };
})();