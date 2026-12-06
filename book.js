// Lightweight Opening Book for Natural Early-Game Play
const OpeningBook = (() => {
  // Maps FEN position key (board + turn + castling) to array of SAN moves
  const BOOK = {
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq": ["e4", "d4", "c4", "Nf3"],
    "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq": ["e5", "c5", "e6", "c6"],
    "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq": ["Nf3", "Nc3", "Bc4"],
    "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq": ["Nc6", "Nf6"],
    "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq": ["Bb5", "Bc4", "d4"],
    "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq": ["Bc5", "Nf6"],
    "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq": ["Nf3", "Nc3", "d4"],
    "rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq": ["d5", "Nf6", "e6"],
    "rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq": ["e6", "c6", "dxc4"],
    "rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR b KQkq": ["dxe4", "Nf6"],
    "rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq": ["d4", "Nf3"]
  };

  function getKey(fen) {
    const parts = fen.split(" ");
    return `${parts[0]} ${parts[1]} ${parts[2]}`;
  }

  function lookupMove(gameInstance) {
    const key = getKey(gameInstance.fen());
    const candidates = BOOK[key];
    if (!candidates || candidates.length === 0) return null;

    const legalMoves = gameInstance.moves({ verbose: true });
    const validCandidates = candidates
      .map(san => legalMoves.find(m => m.san === san))
      .filter(Boolean);

    if (validCandidates.length === 0) return null;
    return validCandidates[Math.floor(Math.random() * validCandidates.length)];
  }

  return { lookupMove };
})();