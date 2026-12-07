// Expanded Opening Book with ECO JSON Loader & Opening Name Detection
const OpeningBook = (() => {
  const BASE_BOOK = {
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq": ["e4", "d4", "c4", "Nf3"],
    "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq": ["e5", "c5", "e6", "c6"],
    "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq": ["Nf3", "Nc3", "Bc4"],
    "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq": ["Nc6", "Nf6"],
    "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq": ["Bb5", "Bc4", "d4"],
    "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq": ["Bc5", "Nf6"],
    "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq": ["a6", "Nf6"],
    "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq": ["Nf3", "Nc3", "c3"],
    "rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq": ["d6", "Nc6", "e6"],
    "rnbqkbnr/pp2pppp/3p4/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq": ["d4", "Bb5+"],
    "rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq": ["d5", "Nf6", "e6"],
    "rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq": ["e6", "c6", "dxc4"],
    "rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq": ["d5", "Nf6", "c5"],
    "rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b KQkq": ["e5", "Nf6", "c5"],
    "rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR b KQkq": ["dxe4", "Nf6"],
    "rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq": ["d4", "Nf3"],
    "rnbqkbnr/pppp1ppp/4p3/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq": ["d5"]
  };

  const dynamicBook = {};
  const openingByFen = {};
  let loadedEco = false;

  function getKey(fen) {
    if (!fen || typeof fen !== "string") return "";
    const parts = fen.trim().split(/\s+/);
    return `${parts[0] || ""} ${parts[1] || "w"} ${parts[2] || "-"}`;
  }

  function addMoveToMap(map, key, san) {
    if (!key || !san) return;
    if (!map[key]) map[key] = [];
    if (!map[key].includes(san)) map[key].push(san);
  }

  function indexOpeningLines(lines) {
    if (!Array.isArray(lines) || typeof Chess !== "function") return;
    for (const entry of lines) {
      if (!entry || typeof entry.moves !== "string") continue;
      const tokens = entry.moves.trim().split(/\s+/).filter(Boolean);
      const runner = new Chess();
      for (const san of tokens) {
        const keyBefore = getKey(runner.fen());
        const moveObj = runner.move(san, { sloppy: true });
        if (!moveObj) break;
        addMoveToMap(dynamicBook, keyBefore, moveObj.san);
        if (entry.name) {
          openingByFen[getKey(runner.fen())] = entry.eco ? `${entry.eco} • ${entry.name}` : entry.name;
        }
      }
    }
  }

  async function loadEcoDatabase(url = "openings-eco.json") {
    if (loadedEco) return;
    loadedEco = true;
    try {
      const res = await fetch(url, { cache: "force-cache" });
      if (!res.ok) return;
      const data = await res.json();
      indexOpeningLines(data);
    } catch {
      // Fallback to built-in book silently
    }
  }

  // Kick off background load immediately in browser environments
  if (typeof fetch === "function") {
    loadEcoDatabase();
  }

  function lookupMove(gameInstance) {
    if (!gameInstance || typeof gameInstance.fen !== "function") return null;
    const key = getKey(gameInstance.fen());
    const combined = [
      ...(dynamicBook[key] || []),
      ...(BASE_BOOK[key] || [])
    ];
    if (combined.length === 0) return null;

    const legalMoves = gameInstance.moves({ verbose: true });
    const validCandidates = combined
      .map((san) => legalMoves.find((m) => m.san === san))
      .filter(Boolean);

    if (validCandidates.length === 0) return null;
    return validCandidates[Math.floor(Math.random() * validCandidates.length)];
  }

  function detectOpeningName(gameInstance) {
    if (!gameInstance || typeof gameInstance.fen !== "function") return "";
    return openingByFen[getKey(gameInstance.fen())] || "";
  }

  return {
    lookupMove,
    detectOpeningName,
    loadEcoDatabase
  };
})();
