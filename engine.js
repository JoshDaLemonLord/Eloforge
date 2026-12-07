// Deep Elo-Calibrated Chess Engine:
// Iterative Deepening, Aspiration Windows, PVS, Late Move Reductions (LMR),
// TT Move Ordering, Killer + Countermove + History Heuristics, NMP & Quiescence Search
const ChessEngine = (() => {
  const PIECE_VALUES = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 20000 };
  const MATE_SCORE = 99999;
  const MAX_PLY = 24;

  // Piece-square tables indexed from White's perspective (row 0 = rank 8, row 7 = rank 1)
  const PST = {
    p: [
      [  0,   0,   0,   0,   0,   0,   0,   0],
      [ 60,  60,  60,  60,  60,  60,  60,  60],
      [ 15,  18,  26,  36,  36,  26,  18,  15],
      [  8,  10,  16,  28,  28,  16,  10,   8],
      [  4,   6,  10,  22,  22,  10,   6,   4],
      [  4,  -4,  -8,   5,   5,  -8,  -4,   4],
      [  6,  10,  10, -18, -18,  10,  10,   6],
      [  0,   0,   0,   0,   0,   0,   0,   0]
    ],
    n: [
      [-50, -40, -30, -30, -30, -30, -40, -50],
      [-40, -20,   0,   5,   5,   0, -20, -40],
      [-30,   5,  14,  20,  20,  14,   5, -30],
      [-30,   5,  16,  24,  24,  16,   5, -30],
      [-30,   0,  16,  24,  24,  16,   0, -30],
      [-30,   5,  12,  16,  16,  12,   5, -30],
      [-40, -20,   0,   6,   6,   0, -20, -40],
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
      [  0,   0,   3,   8,   8,   3,   0,   0]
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
      [ 24,  32,  14,  -5,  -5,  14,  32,  24]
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
  const counterMoves = new Map();

  let searchDeadline = 0;
  let searchTimedOut = false;

  function clearTranspositionTable() {
    transpositionTable.clear();
    historyTable.clear();
    counterMoves.clear();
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
    historyTable.set(key, Math.min(25000, prev + depth * depth * 18));
  }

  function recordCounterMove(prevMove, replyMove) {
    if (!prevMove || !replyMove || replyMove.captured || replyMove.promotion) return;
    const key = `${prevMove.from}-${prevMove.to}`;
    counterMoves.set(key, moveSig(replyMove));
  }

  function getHistoryScore(move) {
    if (move.captured || move.promotion) return 0;
    return historyTable.get(`${move.color}:${move.piece}:${move.to}`) || 0;
  }

  function getEloProfile(elo) {
    const clamped = Math.max(400, Math.min(2000, Number(elo) || 1000));
    if (clamped < 750) {
      return { maxDepth: 1, qDepth: 1, blunderChance: 0.22, noiseCp: 130, timeMs: 80, useBook: false, useNmp: false, useLmr: false };
    }
    if (clamped < 1050) {
      return { maxDepth: 2, qDepth: 2, blunderChance: 0.09, noiseCp: 50, timeMs: 160, useBook: true, useNmp: false, useLmr: false };
    }
    if (clamped < 1350) {
      return { maxDepth: 3, qDepth: 3, blunderChance: 0.04, noiseCp: 28, timeMs: 320, useBook: true, useNmp: true, useLmr: false };
    }
    if (clamped < 1650) {
      return { maxDepth: 4, qDepth: 4, blunderChance: 0.015, noiseCp: 12, timeMs: 700, useBook: true, useNmp: true, useLmr: true };
    }
    return { maxDepth: 5, qDepth: 5, blunderChance: 0.002, noiseCp: 4, timeMs: 1250, useBook: true, useNmp: true, useLmr: true };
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

  function scoreMoveHeuristic(move, ply = 0, ttBestSig = '', counterSig = '') {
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
      score += 260;
    }

    if (!move.captured && !move.promotion) {
      if (ply >= 0 && ply < killers.length) {
        if (killers[ply][0] === sig) score += 8200;
        else if (killers[ply][1] === sig) score += 7200;
      }
      if (counterSig && sig === counterSig) score += 6500;
      score += getHistoryScore(move);
    }

    if (move.piece === 'p' && (move.to[1] === '4' || move.to[1] === '5' || move.to[1] === '6' || move.to[1] === '7')) {
      score += 25;
    }
    if ((move.piece === 'n' || move.piece === 'b') && (move.from[1] === '1' || move.from[1] === '8')) {
      score += 20;
    }
    return score;
  }

  function getOrderedMoves(gameInstance, capturesOnly = false, ply = 0, ttBestSig = '', counterSig = '') {
    let moves = gameInstance.moves({ verbose: true });
    if (capturesOnly) {
      moves = moves.filter((m) => m.captured || m.promotion);
    }
    return moves.sort(
      (a, b) => scoreMoveHeuristic(b, ply, ttBestSig, counterSig) - scoreMoveHeuristic(a, ply, ttBestSig, counterSig)
    );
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

  function canDoNullMove(gameInstance, depth, ply, allowNull, useNmp) {
    if (!useNmp || !allowNull || depth < 3 || ply === 0) return false;
    if (gameInstance.in_check()) return false;
    const board = gameInstance.board();
    let majorOrMinor = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.color === gameInstance.turn() && p.type !== 'p' && p.type !== 'k') {
          majorOrMinor++;
        }
      }
    }
    return majorOrMinor >= 2;
  }

  function alphabeta(
    gameInstance,
    depth,
    qDepth,
    alpha,
    beta,
    isMaximizingWhite,
    ply,
    allowNull,
    prevMove,
    profile
  ) {
    if ((ply & 7) === 0 && Date.now() >= searchDeadline) {
      searchTimedOut = true;
      return evaluateBoard(gameInstance, ply);
    }

    if (gameInstance.game_over()) {
      return evaluateBoard(gameInstance, ply);
    }

    const inCheck = gameInstance.in_check();
    const effectiveDepth = inCheck && ply < 8 ? depth + 1 : depth;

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

    if (canDoNullMove(gameInstance, effectiveDepth, ply, allowNull, profile.useNmp)) {
      const fenParts = gameInstance.fen().trim().split(/\s+/);
      fenParts[1] = fenParts[1] === 'w' ? 'b' : 'w';
      fenParts[3] = '-';
      const nullGame = new Chess();
      if (nullGame.load(fenParts.join(' '))) {
        const R = effectiveDepth >= 4 ? 2 : 1;
        const nullScore = alphabeta(
          nullGame,
          effectiveDepth - 1 - R,
          qDepth,
          alpha,
          beta,
          !isMaximizingWhite,
          ply + 1,
          false,
          null,
          profile
        );
        if (!searchTimedOut) {
          if (isMaximizingWhite && nullScore >= beta) return beta;
          if (!isMaximizingWhite && nullScore <= alpha) return alpha;
        }
      }
    }

    const counterSig = prevMove ? (counterMoves.get(`${prevMove.from}-${prevMove.to}`) || '') : '';
    const moves = getOrderedMoves(gameInstance, false, ply, ttBestSig, counterSig);
    if (moves.length === 0) {
      return evaluateBoard(gameInstance, ply);
    }

    let bestScore;
    let bestMoveFound = moves[0];

    if (isMaximizingWhite) {
      bestScore = -Infinity;
      for (let i = 0; i < moves.length; i++) {
        const move = moves[i];
        const isTacticalOrCheck = Boolean(move.captured || move.promotion || (move.san && move.san.includes('+')));
        const canReduce = profile.useLmr && !inCheck && !isTacticalOrCheck && effectiveDepth >= 3 && ply >= 1 && i >= 4;

        gameInstance.move(move);
        let ev;
        if (i === 0) {
          ev = alphabeta(gameInstance, effectiveDepth - 1, qDepth, alpha, beta, false, ply + 1, true, move, profile);
        } else {
          const reducedDepth = canReduce ? Math.max(1, effectiveDepth - 2) : effectiveDepth - 1;
          ev = alphabeta(gameInstance, reducedDepth, qDepth, alpha, alpha + 1, false, ply + 1, true, move, profile);
          if (!searchTimedOut && ev > alpha && (canReduce || ev < beta)) {
            ev = alphabeta(gameInstance, effectiveDepth - 1, qDepth, alpha, beta, false, ply + 1, true, move, profile);
          }
        }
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
          recordCounterMove(prevMove, move);
          break;
        }
      }
    } else {
      bestScore = Infinity;
      for (let i = 0; i < moves.length; i++) {
        const move = moves[i];
        const isTacticalOrCheck = Boolean(move.captured || move.promotion || (move.san && move.san.includes('+')));
        const canReduce = profile.useLmr && !inCheck && !isTacticalOrCheck && effectiveDepth >= 3 && ply >= 1 && i >= 4;

        gameInstance.move(move);
        let ev;
        if (i === 0) {
          ev = alphabeta(gameInstance, effectiveDepth - 1, qDepth, alpha, beta, true, ply + 1, true, move, profile);
        } else {
          const reducedDepth = canReduce ? Math.max(1, effectiveDepth - 2) : effectiveDepth - 1;
          ev = alphabeta(gameInstance, reducedDepth, qDepth, beta - 1, beta, true, ply + 1, true, move, profile);
          if (!searchTimedOut && ev < beta && (canReduce || ev > alpha)) {
            ev = alphabeta(gameInstance, effectiveDepth - 1, qDepth, alpha, beta, true, ply + 1, true, move, profile);
          }
        }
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
          recordCounterMove(prevMove, move);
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

  function collectRecentPositionKeys(gameInstance) {
    const keys = new Set();
    const history = typeof gameInstance.history === 'function'
      ? gameInstance.history({ verbose: true })
      : [];
    if (!Array.isArray(history) || history.length === 0) {
      return { keys, lastMove: null };
    }

    const lastMove = history[history.length - 1];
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

  function scoreRootMovesAtDepth(gameInstance, moves, depth, isWhite, recentKeys, lastMove, profile, aspAlpha, aspBeta) {
    const ttEntry = transpositionTable.get(getPositionKey(gameInstance));
    const ttBestSig = ttEntry ? (ttEntry.bestMoveSig || '') : '';
    const counterSig = lastMove ? (counterMoves.get(`${lastMove.from}-${lastMove.to}`) || '') : '';
    const ordered = [...moves].sort(
      (a, b) => scoreMoveHeuristic(b, 0, ttBestSig, counterSig) - scoreMoveHeuristic(a, 0, ttBestSig, counterSig)
    );

    const scored = [];
    let alpha = aspAlpha;
    const beta = aspBeta;

    for (const move of ordered) {
      gameInstance.move(move);
      const resultKey = getPositionKey(gameInstance);
      const rawEval = alphabeta(
        gameInstance,
        depth - 1,
        profile.qDepth,
        alpha,
        beta,
        !isWhite,
        1,
        true,
        move,
        profile
      );
      gameInstance.undo();

      if (searchTimedOut) break;

      let sideScore = isWhite ? rawEval : -rawEval;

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

      if (repeatsRecent && sideScore > -80) sideScore -= 170;
      if (isBackAndForth && sideScore > -80) sideScore -= 120;

      scored.push({ move, sideScore, repeatsRecent, isBackAndForth });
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
    const { keys: recentKeys, lastMove } = collectRecentPositionKeys(gameInstance);

    searchDeadline = Date.now() + profile.timeMs;
    searchTimedOut = false;

    let bestScored = [];
    let prevTopScore = null;

    for (let d = 1; d <= profile.maxDepth; d++) {
      if (d > 1 && Date.now() >= searchDeadline) break;

      let aspAlpha = -Infinity;
      let aspBeta = Infinity;
      let window = 65;

      if (d >= 3 && typeof prevTopScore === 'number' && Math.abs(prevTopScore) < 5000) {
        aspAlpha = prevTopScore - window;
        aspBeta = prevTopScore + window;
      }

      let iterationScored = [];
      for (let attempt = 0; attempt < 3; attempt++) {
        searchTimedOut = false;
        iterationScored = scoreRootMovesAtDepth(
          gameInstance,
          moves,
          d,
          isWhite,
          recentKeys,
          lastMove,
          profile,
          aspAlpha,
          aspBeta
        );
        if (searchTimedOut || iterationScored.length !== moves.length) break;

        const sortedTry = [...iterationScored].sort((a, b) => b.sideScore - a.sideScore);
        const topTry = sortedTry[0].sideScore;

        if (aspAlpha === -Infinity || (topTry > aspAlpha && topTry < aspBeta)) {
          prevTopScore = topTry;
          break;
        }
        window *= 2.5;
        aspAlpha = topTry - window;
        aspBeta = topTry + window;
      }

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
      const nonRepetitive = bestScored.slice(1, Math.min(bestScored.length, 6))
        .filter((item) => !item.repeatsRecent && !item.isBackAndForth);
      const pool = nonRepetitive.length > 0 ? nonRepetitive : bestScored.slice(1, Math.min(bestScored.length, 5));
      return pool[Math.floor(Math.random() * pool.length)].move;
    }

    const bestScore = bestScored[0].sideScore;
    const nearBest = bestScored.filter((item) => (bestScore - item.sideScore) <= profile.noiseCp);
    const preferred = nearBest.filter((item) => !item.repeatsRecent && !item.isBackAndForth);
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
