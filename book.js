const OpeningBook = (() => {
  const LINES = [
    // 1. e4 Open Games (Ruy Lopez, Italian, Scotch, Four Knights, King's Gambit)
    ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7"],
    ["e4", "e5", "Nf3", "Nc6", "Bb5", "Nf6", "O-O", "Nxe4", "d4", "Nd6"],
    ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6", "d4", "exd4"],
    ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "d3", "Bc5", "c3", "d6"],
    ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Nxd4", "Bc5", "Be3", "Qf6"],
    ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6", "Bb5", "Bb4", "O-O", "O-O"],
    ["e4", "e5", "f4", "exf4", "Nf3", "g5", "Bc4", "g4", "O-O", "gxf3"],

    // 1. e4 Semi-Open (Sicilian, French, Caro-Kann, Scandinavian)
    ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6"],
    ["e4", "c5", "Nf3", "Nc6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "e5"],
    ["e4", "c5", "Nf3", "e6", "d4", "cxd4", "Nxd4", "a6", "Bd3", "Nf6"],
    ["e4", "c5", "c3", "Nf6", "e5", "Nd5", "d4", "cxd4", "Nf3", "Nc6"],
    ["e4", "e6", "d4", "d5", "Nc3", "Bb4", "e5", "c5", "a3", "Ba5"],
    ["e4", "e6", "d4", "d5", "Nd2", "c5", "exd5", "exd5", "Ngf3", "Nc6"],
    ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Bf5", "Ng3", "Bg6"],
    ["e4", "c6", "d4", "d5", "exd5", "cxd5", "c4", "Nf6", "Nc3", "Nc6"],
    ["e4", "d5", "exd5", "Qxd5", "Nc3", "Qa5", "d4", "Nf6", "Nf3", "Bf5"],

    // 1. d4 Closed & Indian (Queen's Gambit, London, Nimzo, QGD, KID, Grunfeld)
    ["d4", "d5", "c4", "e6", "Nc3", "Nf6", "Bg5", "Be7", "e3", "O-O"],
    ["d4", "d5", "c4", "c6", "Nf3", "Nf6", "Nc3", "dxc4", "a4", "Bf5"],
    ["d4", "d5", "Nf3", "Nf6", "Bf4", "c5", "e3", "Nc6", "c3", "Qb6"],
    ["d4", "Nf6", "c4", "e6", "Nc3", "Bb4", "e3", "O-O", "Bd3", "d5"],
    ["d4", "Nf6", "c4", "e6", "Nf3", "b6", "g3", "Bb7", "Bg2", "Be7"],
    ["d4", "Nf6", "c4", "g6", "Nc3", "Bg7", "e4", "d6", "Nf3", "O-O"],
    ["d4", "Nf6", "c4", "g6", "Nc3", "d5", "cxd5", "Nxd5", "e4", "Nxc3"],

    // Flank Openings (English, Reti)
    ["c4", "e5", "Nc3", "Nf6", "Nf3", "Nc6", "g3", "Bb4", "Bg2", "O-O"],
    ["c4", "c5", "Nc3", "Nc6", "Nf3", "Nf6", "g3", "g6", "Bg2", "Bg7"],
    ["Nf3", "d5", "c4", "c6", "g3", "Nf6", "Bg2", "dxc4", "O-O", "Nbd7"]
  ];

  function getHistorySans(gameInstance) {
    if (!gameInstance || typeof gameInstance.history !== "function") return [];
    const hist = gameInstance.history({ verbose: true });
    return hist.map((m) => m.san);
  }

  function lookupMove(gameInstance, styleKey = "solid") {
    if (!gameInstance || typeof gameInstance.moves !== "function") return null;
    const played = getHistorySans(gameInstance);
    const legal = gameInstance.moves({ verbose: true });
    if (!legal.length) return null;

    // Out of book after 10 plies (5 full moves per side)
    if (played.length >= 10) return null;

    const candidates = [];
    for (const line of LINES) {
      if (line.length <= played.length) continue;
      let matches = true;
      for (let i = 0; i < played.length; i++) {
        if (line[i] !== played[i]) {
          matches = false;
          break;
        }
      }
      if (!matches) continue;
      const nextSan = line[played.length];
      const moveObj = legal.find((m) => m.san === nextSan);
      if (moveObj && !candidates.some((c) => c.san === moveObj.san)) {
        candidates.push(moveObj);
      }
    }

    if (candidates.length === 0) return null;

    if (styleKey === "tactical") {
      const sharpSans = ["c5", "f4", "Bb5", "d4", "Bg5", "exd5", "cxd5", "Nf6"];
      const sharp = candidates.filter((m) => sharpSans.includes(m.san));
      if (sharp.length > 0 && Math.random() < 0.75) {
        return sharp[Math.floor(Math.random() * sharp.length)];
      }
    }

    if (styleKey === "grandmaster" && candidates.length > 1) {
      return Math.random() < 0.7 ? candidates[0] : candidates[1];
    }

    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  return { lookupMove };
})();