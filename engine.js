// Elo-Calibrated Chess Engine with Alpha-Beta Minimax, Transposition Table & Quiescence Search
const ChessEngine = (() => {
  const PIECE_VALUES = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 20000 };

  // Piece-square tables indexed from White's perspective (row 0 = rank 8, row 7 = rank 1)
  const PST = {
    p: [
      [  0,   0,   0,   0,   0,   0,   0,   0],
      [ 55,  55,  55,  55,  55,  55,  55,  55],
      [ 12,  14,  22,  32,  32,  22,  14,  12],
      [  6,   8,  14,  26,  26,  14,   8,   6],
      [  2,   4,   8,  20,  20,   8,   4,   2],
      [  4,  -4,  -8,   4,   4,  -8,  -4,   4],
      [  6,  10,  10, -18, -18,  10,  10,   6],
      [  0,   0,   0,   0,   0,   0,   0,   0]
    ],
    n: [
      [-50, -40, -30, -30, -30, -30, -40, -50],
      [-40, -20,   0,   5,   5,   0, -20, -40],
      [-30,   5,  12,  18,  18,  12,   5, -30],
      [-30,   5,  15,  22,  22,  15,   5, -30],
      [-30,   0,  15,  22,  22,  15,   0, -30],
      [-30,   5,  10,  15,  15,  10,   5, -30],
      [-40, -20,   0,   5,   5,   0, -20, -40],
      [-50, -40, -30, -30, -30, -30, -40, -50]
    ],
    b: [
      [-20, -10, -10, -10, -10, -10, -10, -20],
      [-10,   0,   0,   0,   0,   0,   0, -10],
      [-10,   0,   6,  10,  10,   6,   0, -10],
      [-10,   6,   6,  12,  12,   6,   6, -10],
      [-10,   0,  12,  12,  12,  12,   0, -10],
      [-10,  10,  10,  10,  10,  10,  10, -10],
      [-10,   6,   0,   0,   0,   0,   6, -10],
      [-20, -10, -10, -10, -10, -10, -10, -20]
    ],
    r: [
      [  0,   0,   0,   5,   5,   0,   0,   0],
      [  8,  14,  14,  14,  14,  14,  14,   8],
      [ -4,   0,   0,   0,   0,   0,   0,  -4],
      [ -4,   0,   0,   0,   0,   0,   0,  -4],
      [ -4,   0,   0,   0,   0,   0,   0,  -4],
      [ -4,   0,   0,   0,   0,   0,   0,  -4],
      [ -4,   0,   0,   0,   0,   0,   0,  -4],
      [  0,   0,   2,   6,   6,   2,   0,   0]
    ],
    q: [
      [-20, -10, -10,  -5,  -5, -10, -10, -20],
      [-10,   0,   0,   0,   0,   0,   0, -10],
      [-10,   0,   5,   6,   6,   5,   0, -10],
      [ -5,   0,   5,   6,   6,   5,   0,  -5],
      [  0,   0,   5,   6,   6,   5,   0,  -5],
      [-10,   5,   5,   5,   5,   5,   0, -10],
      [-10,   0,   5,   0,   0,   0,   0, -10],
      [-20, -10, -10,  -5,  -5, -10, -10, -20]
    ],
    kMid: [
      [-30, -40, -40, -50, -50, -40, -40, -30],
      [-30, -40, -40, -50, -50, -40, -40, -30],
      [-30, -40, -40, -50, -50, -40, -40, -30],
      [-30, -40, -40, -50, -50, -40, -40, -30],
      [-20, -30, -30, -40, -40, -30, -30, -20],
      [-10, -20, -20, -20, -20, -20, -20, -10],
      [ 18,  18,   0,  -5,  -5,   0,  18,  18],
      [ 22,  30,  12,  -5,  -5,  12,  30,  22]
    ],
    kEnd: [
      [-50, -40, -30, -20, -20, -30, -40, -50],
      [-30, -20, -10,   0,   0, -10, -20, -30],
      [-30, -10,  20,  30,  30,  20, -10, -30],
      [-30, -10,  30,  40,  40,  30, -10, -30],
      [-30, -10,  30,  40,  40,  30, -10, -30],
      [-30, -10,  20,  30,  30,  20, -10, -30],
      [-30, -30,   0,   0,   0,   0, -30, -30],
      [-50, -30, -30, -30, -30, -30, -30, -50]
    ]
  };

  const TT_MAX_SIZE = 25000;
  const transpositionTable = new Map();

  function clearTranspositionTable() {
    transpositionTable.clear();
  }

  function getPositionKey(gameInstance) {
    const parts = gameInstance.fen().trim().split(/\s+/);
    return `${parts[0] || ''} ${parts[1] || 'w'} ${parts[2] || '-'} ${parts[3] || '-'}`;
  }

  function storeTT(key, depth, score, flag) {
    if (transpositionTable.size >= TT_MAX_SIZE) {
      const oldestKey = transpositionTable.keys().next().value;
      transpositionTable.delete(oldestKey);
    }
    transpositionTable.set(key, { depth, score, flag });
  }

  function getEloProfile(elo) {
    const clamped = Math.max(400, Math.min(2000, Number(elo) || 1000));
    if (clamped < 750) {
      return { depth: 1, qDepth: 1, blunderChance: 0.24, noiseCp: 135, useBook: false };
    }
    if (clamped < 1050) {
      return { depth: 2, qDepth: 2, blunderChance: 0.10, noiseCp: 55, useBook: true };
    }
    if (clamped < 1350) {
      return { depth: 2, qDepth: 3, blunderChance: 0.05, noiseCp: 35, useBook: true };
    }
    if (clamped < 1650) {
      return { depth: 3, qDepth: 3, blunderChance: 0.02, noiseCp: 16, useBook: true };
    }
    return { depth: 3, qDepth: 4, blunderChance: 0.005, noiseCp: 5, useBook: true };
  }

  function isEndgameBoard(board) {
    let nonPawnMaterial = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type !== 'p' && p.type !== 'k') {
          nonPawnMaterial += PIECE_VALUES[p.type];
        }
      }
    }
    return nonPawnMaterial <= 2600;
  }

  function evaluateBoard(gameInstance) {
    if (!gameInstance || typeof gameInstance.board !== 'function') return 0;
    if (gameInstance.in_checkmate()) {
      return gameInstance.turn() === 'w' ? -99999 : 99999;
    }
    if (gameInstance.in_draw() || gameInstance.in_stalemate() || gameInstance.in_threefold_repetition()) {
      return 0;
    }

    const board = gameInstance.board();
    const endgame = isEndgameBoard(board);
    let total = 0;
    let whiteBishops = 0;
    let blackBishops = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (!piece) continue;

        if (piece.type === 'b') {
          if (piece.color === 'w') whiteBishops++;
          else blackBishops++;
        }

        const isWhite = piece.color === 'w';
        const rowIdx = isWhite ? r : 7 - r;
        const table = piece.type === 'k' ? (endgame ? PST.kEnd : PST.kMid) : PST[piece.type];
        const score = PIECE_VALUES[piece.type] + table[rowIdx][c];
        total += isWhite ? score : -score;
      }
    }

    // Bishop pair bonus in open/semi-open positions
    if (whiteBishops >= 2) total += 25;
    if (blackBishops >= 2) total -= 25;

    return total;
  }

  function scoreMoveHeuristic(move) {
    let score = 0;
    if (move.captured) {
      // MVV-LVA: prioritize capturing high-value pieces with low-value pieces
      score += 10 * PIECE_VALUES[move.captured] - PIECE_VALUES[move.piece];
    }
    if (move.promotion) {
      score += PIECE_VALUES[move.promotion] + 500;
    }
    if (move.san && move.san.includes('#')) {
      score += 50000;
    } else if (move.san && move.san.includes('+')) {
      score += 120;
    }
    if (move.piece === 'p' && (move.to[1] === '4' || move.to[1] === '5' || move.to[1] === '6' || move.to[1] === '7')) {
      score += 25;
    }
    if ((move.piece === 'n' || move.piece === 'b') && (move.from[1] === '1' || move.from[1] === '8')) {
      score += 20;
    }
    return score;
  }

  function getOrderedMoves(gameInstance, capturesOnly = false) {
    let moves = gameInstance.moves({ verbose: true });
    if (capturesOnly) {
      moves = moves.filter((m) => m.captured || m.promotion);
    }
    return moves.sort((a, b) => scoreMoveHeuristic(b) - scoreMoveHeuristic(a));
  }

  function quiescence(gameInstance, qDepth, alpha, beta, isMaximizingWhite) {
    const standPat = evaluateBoard(gameInstance);
    if (qDepth <= 0 || gameInstance.game_over()) return standPat;

    if (isMaximizingWhite) {
      if (standPat >= beta) return beta;
      if (standPat > alpha) alpha = standPat;

      const captures = getOrderedMoves(gameInstance, true);
      for (const move of captures) {
        // Delta pruning guard: skip hopeless captures unless promoting
        if (!move.promotion && standPat + PIECE_VALUES[move.captured] + 150 < alpha) {
          continue;
        }
        gameInstance.move(move);
        const score = quiescence(gameInstance, qDepth - 1, alpha, beta, false);
        gameInstance.undo();

        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    } else {
      if (standPat <= alpha) return alpha;
      if (standPat < beta) beta = standPat;

      const captures = getOrderedMoves(gameInstance, true);
      for (const move of captures) {
        if (!move.promotion && standPat - PIECE_VALUES[move.captured] - 150 > beta) {
          continue;
        }
        gameInstance.move(move);
        const score = quiescence(gameInstance, qDepth - 1, alpha, beta, true);
        gameInstance.undo();

        if (score <= alpha) return alpha;
        if (score < beta) beta = score;
      }
      return beta;
    }
  }

  function minimax(gameInstance, depth, qDepth, alpha, beta, isMaximizingWhite) {
    if (gameInstance.game_over()) {
      return evaluateBoard(gameInstance);
    }
    if (depth <= 0) {
      return quiescence(gameInstance, qDepth, alpha, beta, isMaximizingWhite);
    }

    const alphaOrig = alpha;
    const betaOrig = beta;
    const ttKey = getPositionKey(gameInstance);
    const ttEntry = transpositionTable.get(ttKey);
    if (ttEntry && ttEntry.depth >= depth) {
      if (ttEntry.flag === 'exact') return ttEntry.score;
      if (ttEntry.flag === 'lower' && ttEntry.score > alpha) alpha = ttEntry.score;
      if (ttEntry.flag === 'upper' && ttEntry.score < beta) beta = ttEntry.score;
      if (alpha >= beta) return ttEntry.score;
    }

    const moves = getOrderedMoves(gameInstance, false);
    if (moves.length === 0) {
      return evaluateBoard(gameInstance);
    }

    let bestScore;
    if (isMaximizingWhite) {
      bestScore = -Infinity;
      for (const move of moves) {
        gameInstance.move(move);
        const ev = minimax(gameInstance, depth - 1, qDepth, alpha, beta, false);
        gameInstance.undo();

        if (ev > bestScore) bestScore = ev;
        if (ev > alpha) alpha = ev;
        if (beta <= alpha) break;
      }
    } else {
      bestScore = Infinity;
      for (const move of moves) {
        gameInstance.move(move);
        const ev = minimax(gameInstance, depth - 1, qDepth, alpha, beta, true);
        gameInstance.undo();

        if (ev < bestScore) bestScore = ev;
        if (ev < beta) beta = ev;
        if (beta <= alpha) break;
      }
    }

    let flag = 'exact';
    if (bestScore <= alphaOrig) flag = 'upper';
    else if (bestScore >= betaOrig) flag = 'lower';
    storeTT(ttKey, depth, bestScore, flag);

    return bestScore;
  }

  function collectRecentPositionKeys(gameInstance) {
    const keys = new Set();
    const history = typeof gameInstance.history === 'function'
      ? gameInstance.history({ verbose: true })
      : [];
    if (!Array.isArray(history) || history.length === 0) {
      return { keys, lastMove: null };
    }

    const lastMove = history[history.length - 1];
    // Walk backward up to 8 plies to detect recent position repetition
    const stepsBack = Math.min(history.length, 8);
    const undone = [];
    for (let i = 0; i < stepsBack; i++) {
      const m = gameInstance.undo();
      if (!m) break;
      undone.push(m);
      keys.add(getPositionKey(gameInstance));
    }
    for (let i = undone.length - 1; i >= 0; i--) {
      gameInstance.move(undone[i]);
    }
    return { keys, lastMove };
  }

  function findMoveForElo(gameInstance, targetElo) {
    if (!gameInstance) return null;
    const profile = getEloProfile(targetElo);
    const moves = getOrderedMoves(gameInstance, false);
    if (moves.length === 0) return null;
    if (moves.length === 1) return moves[0];

    const isWhite = gameInstance.turn() === 'w';
    const { keys: recentKeys, lastMove } = collectRecentPositionKeys(gameInstance);
    const scored = [];

    for (const move of moves) {
      gameInstance.move(move);
      const resultKey = getPositionKey(gameInstance);
      const rawEval = minimax(gameInstance, profile.depth - 1, profile.qDepth, -Infinity, Infinity, !isWhite);
      gameInstance.undo();

      let sideScore = isWhite ? rawEval : -rawEval;

      // Penalize repeating recent positions or shuffling the same piece back-and-forth when ahead/equal
      const repeatsRecent = recentKeys.has(resultKey);
      const isBackAndForth = Boolean(
        lastMove &&
        lastMove.color === move.color &&
        lastMove.piece === move.piece &&
        lastMove.from === move.to &&
        lastMove.to === move.from &&
        !move.captured &&
        !move.promotion
      );

      if (repeatsRecent && sideScore > -80) {
        sideScore -= 160;
      }
      if (isBackAndForth && sideScore > -80) {
        sideScore -= 110;
      }

      scored.push({ move, sideScore, repeatsRecent, isBackAndForth });
    }

    scored.sort((a, b) => b.sideScore - a.sideScore);

    // Occasional calibrated inaccuracy/blunder at lower Elo, biased away from repetitive shuffles
    if (Math.random() < profile.blunderChance && scored.length > 2) {
      const nonRepetitive = scored.slice(1, Math.min(scored.length, 6))
        .filter((item) => !item.repeatsRecent && !item.isBackAndForth);
      const pool = nonRepetitive.length > 0 ? nonRepetitive : scored.slice(1, Math.min(scored.length, 5));
      return pool[Math.floor(Math.random() * pool.length)].move;
    }

    const bestScore = scored[0].sideScore;
    const nearBest = scored.filter((item) => (bestScore - item.sideScore) <= profile.noiseCp);
    const preferred = nearBest.filter((item) => !item.repeatsRecent && !item.isBackAndForth);
    const candidates = preferred.length > 0 ? preferred : nearBest;

    // Weight slightly toward higher-scoring moves within the noise window
    const weights = candidates.map((_, idx) => Math.max(1, candidates.length - idx));
    const totalWeight = weights.reduce((acc, w) => acc + w, 0);
    let pick = Math.random() * totalWeight;
    for (let i = 0; i < candidates.length; i++) {
      pick -= weights[i];
      if (pick <= 0) return candidates[i].move;
    }

    return candidates[0].move;
  }

  function calculateEloChange(playerElo, botElo, scoreResult) {
    const expected = 1 / (1 + Math.pow(10, (botElo - playerElo) / 400));
    const kFactor = playerElo < 1400 ? 32 : 24;
    return Math.round(kFactor * (scoreResult - expected));
  }

  function classifyMove(evalBefore, evalAfter, playerColor) {
    const diff = playerColor === 'w' ? (evalAfter - evalBefore) : (evalBefore - evalAfter);
    if (diff <= -220) {
      return {
        label: "?? Blunder",
        css: "blunder",
        msg: `Blunder (${(diff / 100).toFixed(1)}). You dropped material or missed a threat.`
      };
    }
    if (diff <= -100) {
      return {
        label: "?! Inaccuracy",
        css: "inaccuracy",
        msg: `Inaccuracy (${(diff / 100).toFixed(1)}). A stronger move was available.`
      };
    }
    if (diff >= 80) {
      return {
        label: "!! Great Move",
        css: "great",
        msg: `Great move! (+${(diff / 100).toFixed(1)}) You improved your position.`
      };
    }
    return { label: "✓ Solid", css: "neutral", msg: "Solid move." };
  }

  return {
    PIECE_VALUES,
    getEloProfile,
    clearTranspositionTable,
    evaluateBoard,
    findMoveForElo,
    calculateEloChange,
    classifyMove
  };
})();
