// Realistic Elo-Calibrated Chess Engine (400 to 1800+ Elo)
const ChessEngine = (() => {
  const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

  // Piece-Square Tables from White's perspective (Row 0 = Rank 8, Row 7 = Rank 1)
  const PST = {
    p: [
      [ 0,  0,  0,  0,  0,  0,  0,  0],
      [50, 50, 50, 50, 50, 50, 50, 50],
      [10, 10, 20, 30, 30, 20, 10, 10],
      [ 5,  5, 10, 25, 25, 10,  5,  5],
      [ 0,  0,  0, 20, 20,  0,  0,  0],
      [ 5, -5,-10,  0,  0,-10, -5,  5],
      [ 5, 10, 10,-20,-20, 10, 10,  5],
      [ 0,  0,  0,  0,  0,  0,  0,  0]
    ],
    n: [
      [-50,-40,-30,-30,-30,-30,-40,-50],
      [-40,-20,  0,  0,  0,  0,-20,-40],
      [-30,  0, 10, 15, 15, 10,  0,-30],
      [-30,  5, 15, 20, 20, 15,  5,-30],
      [-30,  0, 15, 20, 20, 15,  0,-30],
      [-30,  5, 10, 15, 15, 10,  5,-30],
      [-40,-20,  0,  5,  5,  0,-20,-40],
      [-50,-40,-30,-30,-30,-30,-40,-50]
    ],
    b: [
      [-20,-10,-10,-10,-10,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  5, 10, 10,  5,  0,-10],
      [-10,  5,  5, 10, 10,  5,  5,-10],
      [-10,  0, 10, 10, 10, 10,  0,-10],
      [-10, 10, 10, 10, 10, 10, 10,-10],
      [-10,  5,  0,  0,  0,  0,  5,-10],
      [-20,-10,-10,-10,-10,-10,-10,-20]
    ],
    r: [
      [  0,  0,  0,  0,  0,  0,  0,  0],
      [  5, 10, 10, 10, 10, 10, 10,  5],
      [ -5,  0,  0,  0,  0,  0,  0, -5],
      [ -5,  0,  0,  0,  0,  0,  0, -5],
      [ -5,  0,  0,  0,  0,  0,  0, -5],
      [ -5,  0,  0,  0,  0,  0,  0, -5],
      [ -5,  0,  0,  0,  0,  0,  0, -5],
      [  0,  0,  0,  5,  5,  0,  0,  0]
    ],
    q: [
      [-20,-10,-10, -5, -5,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  5,  5,  5,  5,  0,-10],
      [ -5,  0,  5,  5,  5,  5,  0, -5],
      [  0,  0,  5,  5,  5,  5,  0, -5],
      [-10,  5,  5,  5,  5,  5,  0,-10],
      [-10,  0,  5,  0,  0,  0,  0,-10],
      [-20,-10,-10, -5, -5,-10,-10,-20]
    ],
    kMid: [
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-20,-30,-30,-40,-40,-30,-30,-20],
      [-10,-20,-20,-20,-20,-20,-20,-10],
      [ 20, 20,  0,  0,  0,  0, 20, 20],
      [ 20, 30, 10,  0,  0, 10, 30, 20]
    ],
    kEnd: [
      [-50,-40,-30,-20,-20,-30,-40,-50],
      [-30,-20,-10,  0,  0,-10,-20,-30],
      [-30,-10, 20, 30, 30, 20,-10,-30],
      [-30,-10, 30, 40, 40, 30,-10,-30],
      [-30,-10, 30, 40, 40, 30,-10,-30],
      [-30,-10, 20, 30, 30, 20,-10,-30],
      [-30,-30,  0,  0,  0,  0,-30,-30],
      [-50,-30,-30,-30,-30,-30,-30,-50]
    ]
  };

  // Realistic Elo profile: depth, blunder rate, and top-move noise
  function getEloProfile(elo) {
    const clamped = Math.max(400, Math.min(2000, elo));
    if (clamped < 750) {
      return { depth: 1, blunderChance: 0.34, noiseCp: 220, useBook: false };
    }
    if (clamped < 1050) {
      return { depth: 1, blunderChance: 0.16, noiseCp: 110, useBook: true };
    }
    if (clamped < 1350) {
      return { depth: 2, blunderChance: 0.08, noiseCp: 65, useBook: true };
    }
    if (clamped < 1650) {
      return { depth: 2, blunderChance: 0.03, noiseCp: 25, useBook: true };
    }
    return { depth: 3, blunderChance: 0.01, noiseCp: 8, useBook: true };
  }

  function evaluateBoard(gameInstance) {
    if (gameInstance.in_checkmate()) {
      return gameInstance.turn() === 'w' ? -99999 : 99999;
    }
    if (gameInstance.in_draw() || gameInstance.in_stalemate()) {
      return 0;
    }

    const board = gameInstance.board();
    let total = 0;
    let nonPawnMaterial = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type !== 'p' && p.type !== 'k') {
          nonPawnMaterial += PIECE_VALUES[p.type];
        }
      }
    }
    const isEndgame = nonPawnMaterial <= 2600;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (!piece) continue;

        const isWhite = piece.color === 'w';
        const rowIdx = isWhite ? r : 7 - r;
        let table = PST[piece.type];
        if (piece.type === 'k') {
          table = isEndgame ? PST.kEnd : PST.kMid;
        }

        const score = PIECE_VALUES[piece.type] + table[rowIdx][c];
        total += isWhite ? score : -score;
      }
    }
    return total;
  }

  function getOrderedMoves(gameInstance) {
    const moves = gameInstance.moves({ verbose: true });
    return moves.sort((a, b) => {
      let scoreA = 0;
      let scoreB = 0;
      if (a.captured) scoreA += 10 * PIECE_VALUES[a.captured] - PIECE_VALUES[a.piece];
      if (b.captured) scoreB += 10 * PIECE_VALUES[b.captured] - PIECE_VALUES[b.piece];
      if (a.promotion) scoreA += 800;
      if (b.promotion) scoreB += 800;
      if (a.san.includes('+')) scoreA += 50;
      if (b.san.includes('+')) scoreB += 50;
      return scoreB - scoreA;
    });
  }

  function minimax(gameInstance, depth, alpha, beta, isMaximizingWhite) {
    if (depth === 0 || gameInstance.game_over()) {
      return evaluateBoard(gameInstance);
    }

    const moves = getOrderedMoves(gameInstance);
    if (isMaximizingWhite) {
      let maxEval = -Infinity;
      for (let move of moves) {
        gameInstance.move(move);
        const ev = minimax(gameInstance, depth - 1, alpha, beta, false);
        gameInstance.undo();
        maxEval = Math.max(maxEval, ev);
        alpha = Math.max(alpha, ev);
        if (beta <= alpha) break;
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (let move of moves) {
        gameInstance.move(move);
        const ev = minimax(gameInstance, depth - 1, alpha, beta, true);
        gameInstance.undo();
        minEval = Math.min(minEval, ev);
        beta = Math.min(beta, ev);
        if (beta <= alpha) break;
      }
      return minEval;
    }
  }

  function findMoveForElo(gameInstance, targetElo) {
    const profile = getEloProfile(targetElo);
    const moves = getOrderedMoves(gameInstance);
    if (moves.length === 0) return null;

    // Score all candidate moves at the profile's search depth
    const isWhite = gameInstance.turn() === 'w';
    const scored = [];

    for (let move of moves) {
      gameInstance.move(move);
      const rawEval = minimax(gameInstance, profile.depth - 1, -Infinity, Infinity, !isWhite);
      gameInstance.undo();
      // Normalize so higher = better for the moving side
      const sideScore = isWhite ? rawEval : -rawEval;
      scored.push({ move, sideScore });
    }

    scored.sort((a, b) => b.sideScore - a.sideScore);

    // Occasional realistic human blunder/inaccuracy at lower Elos
    if (Math.random() < profile.blunderChance && scored.length > 2) {
      const pool = scored.slice(1, Math.min(scored.length, 6));
      return pool[Math.floor(Math.random() * pool.length)].move;
    }

    // Blend among moves within noiseCp of the best move for natural variety
    const bestScore = scored[0].sideScore;
    const nearBest = scored.filter(item => (bestScore - item.sideScore) <= profile.noiseCp);
    return nearBest[Math.floor(Math.random() * nearBest.length)].move;
  }

  function calculateEloChange(playerElo, botElo, scoreResult) {
    // scoreResult: 1 = win, 0.5 = draw, 0 = loss
    const expected = 1 / (1 + Math.pow(10, (botElo - playerElo) / 400));
    const kFactor = playerElo < 1400 ? 32 : 24;
    return Math.round(kFactor * (scoreResult - expected));
  }

  function classifyMove(evalBefore, evalAfter, playerColor) {
    const diff = playerColor === 'w' ? (evalAfter - evalBefore) : (evalBefore - evalAfter);
    if (diff <= -220) {
      return { label: "?? Blunder", css: "blunder", msg: `Blunder (${(diff / 100).toFixed(1)}). You dropped material or missed a threat.` };
    }
    if (diff <= -100) {
      return { label: "?! Inaccuracy", css: "inaccuracy", msg: `Inaccuracy (${(diff / 100).toFixed(1)}). A stronger move was available.` };
    }
    if (diff >= 80) {
      return { label: "!! Great Move", css: "great", msg: `Great move! (+${(diff / 100).toFixed(1)}) You improved your position.` };
    }
    return { label: "✓ Solid", css: "neutral", msg: "Solid move." };
  }

  return {
    PIECE_VALUES,
    getEloProfile,
    evaluateBoard,
    findMoveForElo,
    calculateEloChange,
    classifyMove
  };
})();