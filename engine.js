// Fixed & Hardened Chess Engine:
// Clean Alpha-Beta + Iterative Deepening + TT + Killer Moves + Quiescence,
// Anti-Shuffle / Anti-Repetition Guard, and Principled Opening/Middlegame Play
const ChessEngine = (() => {
  const PIECE_VALUES = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 20000 };
  const MATE_SCORE = 99999;
  const MAX_PLY = 24;

  // Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
  const PST = {
    p: [
      [  0,   0,   0,   0,   0,   0,   0,   0],
      [ 55,  55,  55,  55,  55,  55,  55,  55],
      [ 14,  16,  24,  34,  34,  24,  16,  14],
      [  8,  10,  16,  26,  26,  16,  10,   8],
      [  4,   6,  12,  22,  22,  12,   6,   4],
      [  2,  -2,  -6,   6,   6,  -6,  -2,   2],
      [  4,   8,   8, -14, -14,   8,   8,   4],
      [  0,   0,   0,   0,   0,   0,   0,   0]
    ],
    n: [
      [-50, -40, -30, -30, -30, -30, -40, -50],
      [-40, -20,   0,   4,   4,   0, -20, -40],
      [-30,   4,  14,  20,  20,  14,   4, -30],
      [-30,   6,  16,  24,  24,  16,   6, -30],
      [-30,   2,  16,  24,  24,  16,   2, -30],
      [-30,   6,  12,  16,  16,  12,   6, -30],
      [-40, -18,   0,   6,   6,   0, -18, -40],
      [-50, -40, -30, -30, -30, -30, -40, -50]
    ],
    b: [
      [-20, -10, -10, -10, -10, -10, -10, -20],
      [-10,   0,   0,   0,   0,   0,   0, -10],
      [-10,   0,   8,  12,  12,   8,   0, -10],
      [-10,   6,   8,  14,  14,   8,   6, -10],
      [-10,   0,  14,  14,  14,  14,   0, -10],
      [-10,  10,  10,  12,  12,  10,  10, -10],
      [-10,   6,   0,   0,   0,   0,   6, -10],
      [-20, -10, -10, -10, -10, -10, -10, -20]
    ],
    r: [
      [  0,   0,   0,   6,   6,   0,   0,   0],
      [ 10,  16,  16,  16,  16,  16,  16,  10],
      [ -4,   0,   0,   0,   0,   0,   0,  -4],
      [ -4,   0,   0,   0,   0,   0,   0,  -4],
      [ -4,   0,   0,   0,   0,   0,   0,  -4],
      [ -4,   0,   0,   0,   0,   0,   0,  -4],
      [ -4,   0,   0,   0,   0,   0,   0,  -4],
      [  0,   0,   4,   8,   8,   4,   0,   0]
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
      [ 16,  16,   0,  -5,  -5,   0,  16,  16],
      [ 22,  30,  14,  -5,  -5,  14,  30,  22]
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

  const TT_MAX_SIZE = 50000;
  const transpositionTable = new Map();
  const killers = Array.from({ length: MAX_PLY + 2 }, () => [null, null]);
  const historyTable = new Map();

  let searchDeadline = 0;
  let searchTimedOut = false;

  function clearTranspositionTable() {
    transpositionTable.clear();
    historyTable.clear();
    for (let p = 0; p < killers.length; p++) {
      killers[p][0] = null;
      killers[p][1] = null;
    }
  }

  function getPositionKey(gameInstance) {
    const parts = gameInstance.fen().trim().split(/\s+/);
    return `${parts[0] || ''} ${parts[1] || 'w'} ${parts[2] || '-'} ${parts[3] || '-'}`;
  }

  function moveSig(move) {
    return move ? `${move.from}-${move.to}-${move.promotion || ''}` : '';
  }

  function storeTT(key, depth, score, flag, bestMoveSig = '') {
    if (transpositionTable.size >= TT_MAX_SIZE) {
      const oldestKey = transpositionTable.keys().next().value;
      transpositionTable.delete(oldestKey);
    }
    transpositionTable.set(key, { depth, score, flag, bestMoveSig });
  }

  function recordKiller(ply, move) {
    if (ply < 0 || ply >= killers.length || move.captured || move.promotion) return;
    const sig = moveSig(move);
    if (killers[ply][0] !== sig) {
      killers[ply][1] = killers[ply][0];
      killers[ply][0] = sig;
    }
  }

  function recordHistory(move, depth) {
    if (move.captured || move.promotion) return;
    const key = `${move.color}:${move.piece}:${move.to}`;
    const prev = historyTable.get(key) || 0;
    historyTable.set(key, Math.min(25000, prev + depth * depth * 16));
  }

  function getHistoryScore(move) {
    if (move.captured || move.promotion) return 0;
    return historyTable.get(`${move.color}:${move.piece}:${move.to}`) || 0;
  }

  function getEloProfile(elo) {
    const clamped = Math.max(400, Math.min(2000, Number(elo) || 1200));
    if (clamped < 750) {
      return { maxDepth: 2, qDepth: 2, blunderChance: 0.16, noiseCp: 85, timeMs: 140, useBook: false };
    }
    if (clamped < 1050) {
      return { maxDepth: 3, qDepth: 3, blunderChance: 0.06, noiseCp: 40, timeMs: 250, useBook: true };
    }
    if (clamped < 1350) {
      return { maxDepth: 4, qDepth: 4, blunderChance: 0.025, noiseCp: 20, timeMs: 450, useBook: true };
    }
    if (clamped < 1650) {
      return { maxDepth: 4, qDepth: 5, blunderChance: 0.008, noiseCp: 8, timeMs: 800, useBook: true };
    }
    return { maxDepth: 5, qDepth: 6, blunderChance: 0.0, noiseCp: 2, timeMs: 1300, useBook: true };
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

  // Returns evaluation in centipawns from White's perspective (+ = White better, - = Black better)
  function evaluateBoard(gameInstance, ply = 0) {
    if (!gameInstance || typeof gameInstance.board !== 'function') return 0;
    if (gameInstance.in_checkmate()) {
      const mateVal = MATE_SCORE - ply;
      return gameInstance.turn() === 'w' ? -mateVal : mateVal;
    }
    if (gameInstance.in_draw() || gameInstance.in_stalemate() || gameInstance.in_threefold_repetition()) {
      return 0;
    }

    const board = gameInstance.board();
    const endgame = isEndgameBoard(board);
    let total = 0;
    let whiteBishops = 0;
    let blackBishops = 0;

    const pawnFiles = { w: Array(8).fill(0), b: Array(8).fill(0) };
    const passedPawns = [];
    let wKingPos = null;
    let bKingPos = null;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (!piece) continue;
        if (piece.type === 'k') {
          if (piece.color === 'w') wKingPos = { r, c };
          else bKingPos = { r, c };
        }
        if (piece.type === 'p') {
          pawnFiles[piece.color][c]++;
          passedPawns.push({ r, c, color: piece.color });
        }
      }
    }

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
        let score = PIECE_VALUES[piece.type] + table[rowIdx][c];

        if (piece.type === 'p') {
          if (pawnFiles[piece.color][c] > 1) score -= 14;
          const hasNeighbor =
            (c > 0 && pawnFiles[piece.color][c - 1] > 0) ||
            (c < 7 && pawnFiles[piece.color][c + 1] > 0);
          if (!hasNeighbor) score -= 14;
        }

        if (piece.type === 'r') {
          const ownPawnsOnFile = pawnFiles[piece.color][c];
          const enemyPawnsOnFile = pawnFiles[isWhite ? 'b' : 'w'][c];
          if (ownPawnsOnFile === 0 && enemyPawnsOnFile === 0) score += 18;
          else if (ownPawnsOnFile === 0) score += 9;
        }

        if (!endgame && piece.type === 'k') {
          const shieldRow = isWhite ? r - 1 : r + 1;
          if (shieldRow >= 0 && shieldRow < 8) {
            for (let dc = -1; dc <= 1; dc++) {
              const fc = c + dc;
              if (fc >= 0 && fc < 8) {
                const p = board[shieldRow][fc];
                if (p && p.type === 'p' && p.color === piece.color) {
                  score += 12;
                }
              }
            }
          }
        }

        total += isWhite ? score : -score;
      }
    }

    for (const pp of passedPawns) {
      const enemyColor = pp.color === 'w' ? 'b' : 'w';
      const adv = pp.color === 'w' ? (6 - pp.r) : (pp.r - 1);
      if (adv <= 0) continue;

      let blockedOrOpposed = false;
      const step = pp.color === 'w' ? -1 : 1;
      for (let rr = pp.r + step; rr >= 0 && rr < 8; rr += step) {
        for (let cc = Math.max(0, pp.c - 1); cc <= Math.min(7, pp.c + 1); cc++) {
          const occ = board[rr][cc];
          if (occ && occ.color === enemyColor && occ.type === 'p') {
            blockedOrOpposed = true;
            break;
          }
        }
        if (blockedOrOpposed) break;
      }

      if (!blockedOrOpposed) {
        const bonus = 18 + adv * adv * 6;
        total += pp.color === 'w' ? bonus : -bonus;
      }
    }

    if (endgame && wKingPos && bKingPos) {
      const wCenterDist = Math.abs(wKingPos.r - 3.5) + Math.abs(wKingPos.c - 3.5);
      const bCenterDist = Math.abs(bKingPos.r - 3.5) + Math.abs(bKingPos.c - 3.5);
      total += Math.round((bCenterDist - wCenterDist) * 5);
    }

    if (whiteBishops >= 2) total += 28;
    if (blackBishops >= 2) total -= 28;

    return total;
  }

  function scoreMoveHeuristic(move, ply = 0, ttBestSig = '') {
    let score = 0;
    const sig = moveSig(move);
    if (ttBestSig && sig === ttBestSig) score += 100000;

    if (move.captured) {
      score += 12000 + (10 * PIECE_VALUES[move.captured] - PIECE_VALUES[move.piece]);
    }
    if (move.promotion) {
      score += 15000 + PIECE_VALUES[move.promotion];
    }
    if (move.san && move.san.includes('#')) {
      score += 90000;
    } else if (move.san && move.san.includes('+')) {
      score += 240;
    }

    if (!move.captured && !move.promotion) {
      if (ply >= 0 && ply < killers.length) {
        if (killers[ply][0] === sig) score += 8000;
        else if (killers[ply][1] === sig) score += 7000;
      }
      score += getHistoryScore(move);
    }

    // Encourage developing knights/bishops and central/active pawn moves
    if (move.piece === 'n' || move.piece === 'b') {
      if (['c3', 'f3', 'd2', 'e2', 'c6', 'f6', 'd7', 'e7', 'c4', 'f4', 'b5', 'g4', 'c5', 'f5'].includes(move.to)) {
        score += 45;
      }
    }
    if (move.piece === 'p' && ['e4', 'd4', 'c4', 'e5', 'd5', 'c5'].includes(move.to)) {
      score += 40;
    }

    return score;
  }

  function getOrderedMoves(gameInstance, capturesOnly = false, ply = 0, ttBestSig = '') {
    let moves = gameInstance.moves({ verbose: true });
    if (capturesOnly) {
      moves = moves.filter((m) => m.captured || m.promotion);
    }
    return moves.sort((a, b) => scoreMoveHeuristic(b, ply, ttBestSig) - scoreMoveHeuristic(a, ply, ttBestSig));
  }

  function quiescence(gameInstance, qDepth, alpha, beta, isMaximizingWhite, ply = 0) {
    const standPat = evaluateBoard(gameInstance, ply);
    if (qDepth <= 0 || gameInstance.game_over()) return standPat;

    if (isMaximizingWhite) {
      if (standPat >= beta) return beta;
      if (standPat > alpha) alpha = standPat;

      const captures = getOrderedMoves(gameInstance, true, ply);
      for (const move of captures) {
        if (!move.promotion && standPat + PIECE_VALUES[move.captured] + 150 < alpha) {
          continue;
        }
        gameInstance.move(move);
        const score = quiescence(gameInstance, qDepth - 1, alpha, beta, false, ply + 1);
        gameInstance.undo();

        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    } else {
      if (standPat <= alpha) return alpha;
      if (standPat < beta) beta = standPat;

      const captures = getOrderedMoves(gameInstance, true, ply);
      for (const move of captures) {
        if (!move.promotion && standPat - PIECE_VALUES[move.captured] - 150 > beta) {
          continue;
        }
        gameInstance.move(move);
        const score = quiescence(gameInstance, qDepth - 1, alpha, beta, true, ply + 1);
        gameInstance.undo();

        if (score <= alpha) return alpha;
        if (score < beta) beta = score;
      }
      return beta;
    }
  }

  function minimax(gameInstance, depth, qDepth, alpha, beta, isMaximizingWhite, ply = 0) {
    if ((ply & 7) === 0 && Date.now() >= searchDeadline) {
      searchTimedOut = true;
      return evaluateBoard(gameInstance, ply);
    }

    if (gameInstance.game_over()) {
      return evaluateBoard(gameInstance, ply);
    }

    const inCheck = gameInstance.in_check();
    const effectiveDepth = inCheck && ply < 6 ? depth + 1 : depth;

    if (effectiveDepth <= 0) {
      return quiescence(gameInstance, qDepth, alpha, beta, isMaximizingWhite, ply);
    }

    const alphaOrig = alpha;
    const betaOrig = beta;
    const ttKey = getPositionKey(gameInstance);
    const ttEntry = transpositionTable.get(ttKey);
    let ttBestSig = '';

    if (ttEntry) {
      ttBestSig = ttEntry.bestMoveSig || '';
      if (ttEntry.depth >= effectiveDepth) {
        if (ttEntry.flag === 'exact') return ttEntry.score;
        if (ttEntry.flag === 'lower' && ttEntry.score > alpha) alpha = ttEntry.score;
        if (ttEntry.flag === 'upper' && ttEntry.score < beta) beta = ttEntry.score;
        if (alpha >= beta) return ttEntry.score;
      }
    }

    const moves = getOrderedMoves(gameInstance, false, ply, ttBestSig);
    if (moves.length === 0) {
      return evaluateBoard(gameInstance, ply);
    }

    let bestScore;
    let bestMoveFound = moves[0];

    if (isMaximizingWhite) {
      bestScore = -Infinity;
      for (const move of moves) {
        gameInstance.move(move);
        const ev = minimax(gameInstance, effectiveDepth - 1, qDepth, alpha, beta, false, ply + 1);
        gameInstance.undo();

        if (searchTimedOut) break;

        if (ev > bestScore) {
          bestScore = ev;
          bestMoveFound = move;
        }
        if (ev > alpha) alpha = ev;
        if (beta <= alpha) {
          recordKiller(ply, move);
          recordHistory(move, effectiveDepth);
          break;
        }
      }
    } else {
      bestScore = Infinity;
      for (const move of moves) {
        gameInstance.move(move);
        const ev = minimax(gameInstance, effectiveDepth - 1, qDepth, alpha, beta, true, ply + 1);
        gameInstance.undo();

        if (searchTimedOut) break;

        if (ev < bestScore) {
          bestScore = ev;
          bestMoveFound = move;
        }
        if (ev < beta) beta = ev;
        if (beta <= alpha) {
          recordKiller(ply, move);
          recordHistory(move, effectiveDepth);
          break;
        }
      }
    }

    if (!searchTimedOut) {
      let flag = 'exact';
      if (bestScore <= alphaOrig) flag = 'upper';
      else if (bestScore >= betaOrig) flag = 'lower';
      storeTT(ttKey, effectiveDepth, bestScore, flag, moveSig(bestMoveFound));
    }

    return bestScore;
  }

  // Non-destructive history inspection: replays history on a scratch Chess instance
  function inspectHistoryNonDestructive(gameInstance) {
    const recentKeys = new Set();
    let lastMove = null;
    let prevOwnMove = null;

    if (typeof gameInstance.history !== 'function' || typeof Chess !== 'function') {
      return { recentKeys, lastMove, prevOwnMove };
    }

    const verboseHistory = gameInstance.history({ verbose: true });
    if (!Array.isArray(verboseHistory) || verboseHistory.length === 0) {
      return { recentKeys, lastMove, prevOwnMove };
    }

    lastMove = verboseHistory[verboseHistory.length - 1];
    const sideToMove = gameInstance.turn();
    for (let i = verboseHistory.length - 1; i >= 0; i--) {
      if (verboseHistory[i].color === sideToMove) {
        prevOwnMove = verboseHistory[i];
        break;
      }
    }

    const scratch = new Chess();
    for (let i = 0; i < verboseHistory.length; i++) {
      scratch.move(verboseHistory[i]);
      if (i >= verboseHistory.length - 8) {
        recentKeys.add(getPositionKey(scratch));
      }
    }

    return { recentKeys, lastMove, prevOwnMove };
  }

  // Produces a post-move FEN string without mutating the live gameInstance
  function getPreviewKeyAfterMove(gameInstance, move) {
    if (typeof Chess !== 'function' || typeof gameInstance.fen !== 'function') return '';
    const scratch = new Chess();
    if (!scratch.load(gameInstance.fen())) return '';
    scratch.move(move);
    return getPositionKey(scratch);
  }

  function scoreRootMovesAtDepth(gameInstance, moves, depth, qDepth, isWhite, recentKeys, prevOwnMove) {
    const ttEntry = transpositionTable.get(getPositionKey(gameInstance));
    const ttBestSig = ttEntry ? (ttEntry.bestMoveSig || '') : '';
    const ordered = [...moves].sort((a, b) => scoreMoveHeuristic(b, 0, ttBestSig) - scoreMoveHeuristic(a, 0, ttBestSig));

    const scored = [];
    let alpha = -Infinity;
    const beta = Infinity;

    for (const move of ordered) {
      gameInstance.move(move);
      const rawEval = minimax(gameInstance, depth - 1, qDepth, alpha, beta, !isWhite, 1);
      gameInstance.undo();

      if (searchTimedOut) break;

      let sideScore = isWhite ? rawEval : -rawEval;
      const resultKey = getPreviewKeyAfterMove(gameInstance, move);
      const repeatsRecent = Boolean(resultKey && recentKeys.has(resultKey));

      // Detect direct A -> B -> A shuffle with the same piece
      const isShuffleBack = Boolean(
        prevOwnMove &&
        prevOwnMove.piece === move.piece &&
        prevOwnMove.from === move.to &&
        prevOwnMove.to === move.from &&
        !move.captured &&
        !move.promotion
      );

      if (repeatsRecent && sideScore < 400) {
        sideScore -= 240;
      }
      if (isShuffleBack && sideScore < 400) {
        sideScore -= 180;
      }

      scored.push({ move, sideScore, repeatsRecent, isShuffleBack });
      if (sideScore > alpha) alpha = sideScore;
    }

    return scored;
  }

  function findMoveForElo(gameInstance, targetElo) {
    if (!gameInstance) return null;
    const profile = getEloProfile(targetElo);
    const moves = gameInstance.moves({ verbose: true });
    if (moves.length === 0) return null;
    if (moves.length === 1) return moves[0];

    const isWhite = gameInstance.turn() === 'w';
    const { recentKeys, prevOwnMove } = inspectHistoryNonDestructive(gameInstance);

    searchDeadline = Date.now() + profile.timeMs;
    searchTimedOut = false;

    let bestScored = [];
    for (let d = 1; d <= profile.maxDepth; d++) {
      if (d > 1 && Date.now() >= searchDeadline) break;
      const iterationScored = scoreRootMovesAtDepth(
        gameInstance,
        moves,
        d,
        profile.qDepth,
        isWhite,
        recentKeys,
        prevOwnMove
      );
      if (iterationScored.length === moves.length) {
        bestScored = iterationScored;
      } else if (bestScored.length === 0 && iterationScored.length > 0) {
        bestScored = iterationScored;
      }
      if (searchTimedOut) break;
    }

    if (bestScored.length === 0) {
      return moves[Math.floor(Math.random() * moves.length)];
    }

    bestScored.sort((a, b) => b.sideScore - a.sideScore);

    if (Math.random() < profile.blunderChance && bestScored.length > 2) {
      const nonShuffle = bestScored.slice(1, Math.min(bestScored.length, 5))
        .filter((item) => !item.repeatsRecent && !item.isShuffleBack);
      const pool = nonShuffle.length > 0 ? nonShuffle : bestScored.slice(1, Math.min(bestScored.length, 4));
      return pool[Math.floor(Math.random() * pool.length)].move;
    }

    const bestScore = bestScored[0].sideScore;
    const nearBest = bestScored.filter((item) => (bestScore - item.sideScore) <= profile.noiseCp);
    const preferred = nearBest.filter((item) => !item.repeatsRecent && !item.isShuffleBack);
    const candidates = preferred.length > 0 ? preferred : nearBest;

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
