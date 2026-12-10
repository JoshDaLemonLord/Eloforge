// EloForge Chess Engine — 5 Bot Personalities, Piece-Square Tables, Null-Move & Iterative PVS Search
const ChessEngine = (() => {
  const PIECE_VALUES = { p: 100, n: 320, b: 335, r: 500, q: 920, k: 20000 };
  const MATE_SCORE = 100000;
  const MAX_PLY = 64;
  const TT_MAX_SIZE = 150000;
  const transpositionTable = new Map();
  const killers = Array.from({ length: MAX_PLY }, () => [null, null]);
  const historyTable = new Map();

  // Piece-Square Tables (from White's perspective, rank 8 at row 0 -> rank 1 at row 7)
  const PST = {
    p: [
      [  0,   0,   0,   0,   0,   0,   0,   0],
      [ 55,  55,  55,  60,  60,  55,  55,  55],
      [ 14,  14,  24,  34,  34,  24,  14,  14],
      [  6,   6,  14,  28,  28,  14,   6,   6],
      [  0,   0,   4,  24,  24,   4,   0,   0],
      [  5,  -4,  -8,   0,   0,  -8,  -4,   5],
      [  5,  10,  10, -22, -22,  10,  10,   5],
      [  0,   0,   0,   0,   0,   0,   0,   0]
    ],
    n: [
      [-50, -40, -30, -30, -30, -30, -40, -50],
      [-40, -20,   0,   4,   4,   0, -20, -40],
      [-30,   4,  14,  18,  18,  14,   4, -30],
      [-30,   6,  18,  24,  24,  18,   6, -30],
      [-30,   2,  16,  22,  22,  16,   2, -30],
      [-30,   6,  12,  16,  16,  12,   6, -30],
      [-40, -20,   0,   6,   6,   0, -20, -40],
      [-50, -40, -30, -30, -30, -30, -40, -50]
    ],
    b: [
      [-20, -10, -10, -10, -10, -10, -10, -20],
      [-10,   4,   0,   0,   0,   0,   4, -10],
      [-10,   6,  10,  12,  12,  10,   6, -10],
      [-10,   6,   6,  12,  12,   6,   6, -10],
      [-10,   2,  12,  12,  12,  12,   2, -10],
      [-10,  10,  10,  10,  10,  10,  10, -10],
      [-10,   6,   0,   0,   0,   0,   6, -10],
      [-20, -10, -10, -10, -10, -10, -10, -20]
    ],
    r: [
      [  4,   4,   6,   8,   8,   6,   4,   4],
      [ 14,  18,  18,  18,  18,  18,  18,  14],
      [ -4,   0,   0,   0,   0,   0,   0,  -4],
      [ -4,   0,   0,   0,   0,   0,   0,  -4],
      [ -4,   0,   0,   0,   0,   0,   0,  -4],
      [ -4,   0,   0,   0,   0,   0,   0,  -4],
      [ -4,   0,   0,   2,   2,   0,   0,  -4],
      [  0,   0,   4,   8,   8,   4,   0,   0]
    ],
    q: [
      [-20, -10, -10,  -5,  -5, -10, -10, -20],
      [-10,   0,   0,   0,   0,   0,   0, -10],
      [-10,   0,   6,   6,   6,   6,   0, -10],
      [ -5,   0,   6,   8,   8,   6,   0,  -5],
      [  0,   0,   6,   8,   8,   6,   0,  -5],
      [-10,   6,   6,   6,   6,   6,   0, -10],
      [-10,   0,   6,   0,   0,   0,   0, -10],
      [-20, -10, -10,  -5,  -5, -10, -10, -20]
    ],
    kMid: [
      [-30, -40, -40, -50, -50, -40, -40, -30],
      [-30, -40, -40, -50, -50, -40, -40, -30],
      [-30, -40, -40, -50, -50, -40, -40, -30],
      [-30, -40, -40, -50, -50, -40, -40, -30],
      [-20, -30, -30, -40, -40, -30, -30, -20],
      [-10, -20, -20, -20, -20, -20, -20, -10],
      [ 20,  20,  -4,  -8,  -8,  -4,  20,  20],
      [ 20,  34,  14,   0,   0,  14,  34,  20]
    ],
    kEnd: [
      [-50, -35, -25, -20, -20, -25, -35, -50],
      [-30, -15,   0,   5,   5,   0, -15, -30],
      [-25,   5,  18,  22,  22,  18,   5, -25],
      [-20,   5,  22,  28,  28,  22,   5, -20],
      [-20,   5,  22,  28,  28,  22,   5, -20],
      [-25,   5,  18,  22,  22,  18,   5, -25],
      [-30, -15,   0,   5,   5,   0, -15, -30],
      [-50, -35, -25, -20, -20, -25, -35, -50]
    ]
  };

  const BOT_STYLES = {
    casual: {
      key: "casual",
      name: "Casual Clubber",
      elo: 950,
      maxDepth: 6,
      qDepth: 7,
      timeMs: 550,
      blunderChance: 0.045,
      noiseCp: 26,
      useBook: true,
      weights: { attack: 0.85, structure: 0.85, mobility: 0.9, endgame: 0.9, passedPawn: 0.9 }
    },
    solid: {
      key: "solid",
      name: "Solid Positional",
      elo: 1350,
      maxDepth: 8,
      qDepth: 9,
      timeMs: 950,
      blunderChance: 0.01,
      noiseCp: 10,
      useBook: true,
      weights: { attack: 0.9, structure: 1.45, mobility: 1.15, endgame: 1.1, passedPawn: 1.15 }
    },
    tactical: {
      key: "tactical",
      name: "Tactical Aggressor",
      elo: 1650,
      maxDepth: 10,
      qDepth: 11,
      timeMs: 1450,
      blunderChance: 0.002,
      noiseCp: 4,
      useBook: true,
      weights: { attack: 1.65, structure: 0.85, mobility: 1.45, endgame: 1.0, passedPawn: 1.1 }
    },
    endgame: {
      key: "endgame",
      name: "Endgame Grinder",
      elo: 1900,
      maxDepth: 12,
      qDepth: 12,
      timeMs: 2000,
      blunderChance: 0,
      noiseCp: 0,
      useBook: true,
      weights: { attack: 0.95, structure: 1.35, mobility: 1.1, endgame: 1.65, passedPawn: 1.7 }
    },
    grandmaster: {
      key: "grandmaster",
      name: "Grandmaster Engine",
      elo: 2250,
      maxDepth: 15,
      qDepth: 14,
      timeMs: 2800,
      blunderChance: 0,
      noiseCp: 0,
      useBook: true,
      weights: { attack: 1.3, structure: 1.3, mobility: 1.3, endgame: 1.35, passedPawn: 1.4 }
    }
  };

  let searchDeadline = 0;
  let searchTimedOut = false;
  let nodes = 0;

  function resolveStyleProfile(eloOrStyle) {
    if (typeof eloOrStyle === "string" && BOT_STYLES[eloOrStyle]) {
      return BOT_STYLES[eloOrStyle];
    }
    const rating = Math.max(400, Math.min(3200, Number(eloOrStyle) || 1200));
    if (rating < 1150) return { ...BOT_STYLES.casual, elo: rating };
    if (rating < 1500) return { ...BOT_STYLES.solid, elo: rating };
    if (rating < 1775) return { ...BOT_STYLES.tactical, elo: rating };
    if (rating < 2050) return { ...BOT_STYLES.endgame, elo: rating };
    return { ...BOT_STYLES.grandmaster, elo: rating };
  }

  function getEloProfile(eloOrStyle) {
    return resolveStyleProfile(eloOrStyle);
  }

  function clearTranspositionTable() {
    transpositionTable.clear();
    historyTable.clear();
    for (let ply = 0; ply < killers.length; ply++) killers[ply] = [null, null];
  }

  function moveSig(move) {
    return move ? `${move.from}-${move.to}-${move.promotion || ''}` : '';
  }

  function getPositionKey(game) {
    const fields = game.fen().trim().split(/\s+/);
    return `${fields[0]} ${fields[1]} ${fields[2]} ${fields[3]} ${fields[4] || '0'}`;
  }

  function scoreToTable(score, ply) {
    if (score > MATE_SCORE - MAX_PLY) return score + ply;
    if (score < -MATE_SCORE + MAX_PLY) return score - ply;
    return score;
  }

  function scoreFromTable(score, ply) {
    if (score > MATE_SCORE - MAX_PLY) return score - ply;
    if (score < -MATE_SCORE + MAX_PLY) return score + ply;
    return score;
  }

  function storeTT(key, depth, score, flag, bestMoveSig) {
    const old = transpositionTable.get(key);
    if (old && old.depth > depth && flag !== 'exact') return;
    if (transpositionTable.size >= TT_MAX_SIZE && !old) {
      let removed = 0;
      for (const oldKey of transpositionTable.keys()) {
        transpositionTable.delete(oldKey);
        if (++removed >= TT_MAX_SIZE / 4) break;
      }
    }
    transpositionTable.set(key, { depth, score, flag, bestMoveSig });
  }

  function recordKiller(ply, move) {
    if (ply >= MAX_PLY || move.captured || move.promotion) return;
    const sig = moveSig(move);
    if (killers[ply][0] !== sig) killers[ply] = [sig, killers[ply][0]];
  }

  function historyScore(move) {
    return historyTable.get(`${move.color}:${move.piece}:${move.to}`) || 0;
  }

  function recordHistory(move, depth) {
    if (move.captured || move.promotion) return;
    const key = `${move.color}:${move.piece}:${move.to}`;
    const old = historyTable.get(key) || 0;
    historyTable.set(
      key,
      Math.max(-30000, Math.min(30000, old + depth * depth * 24 - (old * Math.abs(depth * depth * 24)) / 30000))
    );
  }

  function isEndgameBoard(board) {
    let material = 0;
    for (const row of board) {
      for (const piece of row) {
        if (piece && piece.type !== 'p' && piece.type !== 'k') {
          material += PIECE_VALUES[piece.type];
        }
      }
    }
    return material <= 2600;
  }

  function pstValue(type, color, r, c, endgame) {
    const row = color === 'w' ? r : 7 - r;
    if (type === 'k') {
      return (endgame ? PST.kEnd : PST.kMid)[row][c];
    }
    return PST[type] ? PST[type][row][c] : 0;
  }

  function evaluateBoard(game, ply = 0, weights = null) {
    if (!game || typeof game.board !== 'function') return 0;
    if (game.in_checkmate()) return game.turn() === 'w' ? -MATE_SCORE + ply : MATE_SCORE - ply;
    if (game.in_draw() || game.in_stalemate() || game.in_threefold_repetition()) return 0;

    const w = weights || { attack: 1, structure: 1, mobility: 1, endgame: 1, passedPawn: 1 };
    const board = game.board();
    const endgame = isEndgameBoard(board);
    const pawns = { w: Array(8).fill(0), b: Array(8).fill(0) };
    const pawnList = [];
    const bishops = { w: 0, b: 0 };
    const kings = { w: null, b: null };
    let totalMaterial = 0;
    let score = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (!piece) continue;
        if (piece.type === 'p') {
          pawns[piece.color][c]++;
          pawnList.push({ r, c, color: piece.color });
        }
        if (piece.type === 'b') bishops[piece.color]++;
        if (piece.type === 'k') kings[piece.color] = { r, c };
        if (piece.type !== 'p' && piece.type !== 'k') totalMaterial += PIECE_VALUES[piece.type];
      }
    }

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (!piece) continue;
        const white = piece.color === 'w';
        const sign = white ? 1 : -1;
        const enemy = white ? 'b' : 'w';
        const advance = white ? 7 - r : r;
        let value = PIECE_VALUES[piece.type] + pstValue(piece.type, piece.color, r, c, endgame);

        if (piece.type === 'p') {
          if (pawns[piece.color][c] > 1) value -= Math.round(18 * w.structure);
          const isolated = (c === 0 || !pawns[piece.color][c - 1]) &&
            (c === 7 || !pawns[piece.color][c + 1]);
          if (isolated) value -= Math.round(14 * w.structure);

          let supported = false;
          for (const dc of [-1, 1]) {
            const sf = c + dc;
            const sr = r + (white ? 1 : -1);
            if (sf >= 0 && sf < 8 && sr >= 0 && sr < 8 &&
                board[sr][sf]?.type === 'p' && board[sr][sf]?.color === piece.color) {
              supported = true;
            }
          }
          if (supported) value += Math.round(8 * w.structure);
        } else if (piece.type === 'n') {
          // Outpost bonus when protected by own pawn and safe from enemy pawns
          const outpostRank = white ? (r === 3 || r === 4) : (r === 4 || r === 3);
          if (outpostRank) {
            const sr = r + (white ? 1 : -1);
            const hasPawnSupport = (c > 0 && board[sr]?.[c - 1]?.type === 'p' && board[sr]?.[c - 1]?.color === piece.color) ||
              (c < 7 && board[sr]?.[c + 1]?.type === 'p' && board[sr]?.[c + 1]?.color === piece.color);
            if (hasPawnSupport) value += Math.round(18 * w.structure);
          }
        } else if (piece.type === 'r') {
          if (pawns[piece.color][c] === 0) {
            value += pawns[enemy][c] === 0 ? Math.round(24 * w.attack) : Math.round(12 * w.attack);
          }
          if (advance === 6) value += Math.round(20 * w.attack);
        } else if (piece.type === 'q' || piece.type === 'b' || piece.type === 'n') {
          // King-zone proximity pressure
          const enemyKing = kings[enemy];
          if (enemyKing && !endgame) {
            const dist = Math.abs(r - enemyKing.r) + Math.abs(c - enemyKing.c);
            if (dist <= 5) value += Math.round((6 - dist) * 5 * w.attack);
          }
        } else if (piece.type === 'k') {
          if (!endgame) {
            const shieldRow = white ? r - 1 : r + 1;
            if (shieldRow >= 0 && shieldRow < 8) {
              for (let dc = -1; dc <= 1; dc++) {
                const file = c + dc;
                if (file >= 0 && file < 8) {
                  const shield = board[shieldRow][file];
                  if (shield?.type === 'p' && shield.color === piece.color) {
                    value += Math.round(14 * w.structure);
                  }
                }
              }
            }
          }
        }
        score += sign * value;
      }
    }

    // Passed pawns
    for (const pawn of pawnList) {
      const enemy = pawn.color === 'w' ? 'b' : 'w';
      let passed = true;
      for (let r = 0; r < 8 && passed; r++) {
        const ahead = pawn.color === 'w' ? r < pawn.r : r > pawn.r;
        if (!ahead) continue;
        for (let c = Math.max(0, pawn.c - 1); c <= Math.min(7, pawn.c + 1); c++) {
          if (board[r][c]?.color === enemy && board[r][c]?.type === 'p') {
            passed = false;
            break;
          }
        }
      }
      if (passed) {
        const advance = pawn.color === 'w' ? 6 - pawn.r : pawn.r - 1;
        const base = Math.max(0, advance) ** 2 * (endgame ? 13 : 7) + 14;
        const bonus = Math.round(base * w.passedPawn);
        score += pawn.color === 'w' ? bonus : -bonus;
      }
    }

    // Bishop pair
    if (bishops.w >= 2) score += Math.round(34 * w.mobility);
    if (bishops.b >= 2) score -= Math.round(34 * w.mobility);

    // Endgame king activity & opposition
    if (endgame && kings.w && kings.b) {
      const distance = Math.abs(kings.w.r - kings.b.r) + Math.abs(kings.w.c - kings.b.c);
      const pawnDelta = pawns.w.reduce((a, b) => a + b, 0) - pawns.b.reduce((a, b) => a + b, 0);
      if (pawnDelta !== 0) {
        score += Math.round(Math.sign(pawnDelta) * (14 - distance) * 6 * w.endgame);
      }
      if (totalMaterial < 1400) {
        score += Math.round((7 - distance) * Math.sign(score || 1) * 4 * w.endgame);
      }
    }

    return score;
  }

  function evaluateForSide(game, ply, weights) {
    const whiteScore = evaluateBoard(game, ply, weights);
    return game.turn() === 'w' ? whiteScore : -whiteScore;
  }

  function moveOrderScore(move, ply, ttMove) {
    const sig = moveSig(move);
    if (sig === ttMove) return 2000000;
    let score = 0;
    if (move.captured) score += 100000 + (PIECE_VALUES[move.captured] || 0) * 16 - PIECE_VALUES[move.piece];
    if (move.promotion) score += 90000 + (PIECE_VALUES[move.promotion] || 0);
    if (move.san?.includes('#')) score += 85000;
    else if (move.san?.includes('+')) score += 1200;
    if (!move.captured && !move.promotion && ply < MAX_PLY) {
      if (killers[ply][0] === sig) score += 70000;
      else if (killers[ply][1] === sig) score += 60000;
      score += historyScore(move);
    }
    return score;
  }

  function orderedMoves(moves, ply, ttMove = '') {
    return moves.sort((a, b) => moveOrderScore(b, ply, ttMove) - moveOrderScore(a, ply, ttMove));
  }

  function shouldStop() {
    nodes++;
    if ((nodes & 127) === 0 && Date.now() >= searchDeadline) searchTimedOut = true;
    return searchTimedOut;
  }

  function quiescence(game, alpha, beta, ply, qDepth, weights) {
    if (shouldStop()) return evaluateForSide(game, ply, weights);
    if (game.in_draw() || game.in_threefold_repetition()) return 0;
    if (ply >= MAX_PLY) return evaluateForSide(game, ply, weights);

    const inCheck = game.in_check();
    if (!inCheck) {
      const standPat = evaluateForSide(game, ply, weights);
      if (standPat >= beta) return standPat;
      if (standPat > alpha) alpha = standPat;
      if (qDepth <= 0) return alpha;
    }

    let moves = game.moves({ verbose: true });
    if (!moves.length) return inCheck ? -MATE_SCORE + ply : 0;
    if (!inCheck) moves = moves.filter((move) => move.captured || move.promotion);
    orderedMoves(moves, ply);

    for (const move of moves) {
      game.move(move);
      const score = -quiescence(game, -beta, -alpha, ply + 1, qDepth - 1, weights);
      game.undo();
      if (searchTimedOut) return alpha;
      if (score >= beta) return score;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function negamax(game, depth, qDepth, alpha, beta, ply, weights) {
    if (shouldStop()) return evaluateForSide(game, ply, weights);
    if (game.in_draw() || game.in_threefold_repetition()) return 0;
    if (ply >= MAX_PLY) return evaluateForSide(game, ply, weights);

    const inCheck = game.in_check();
    if (inCheck) depth++;
    if (depth <= 0) return quiescence(game, alpha, beta, ply, qDepth, weights);

    const alphaOriginal = alpha;
    const betaOriginal = beta;
    const key = getPositionKey(game);
    const entry = transpositionTable.get(key);
    const ttMove = entry?.bestMoveSig || '';
    if (entry && entry.depth >= depth) {
      const ttScore = scoreFromTable(entry.score, ply);
      if (entry.flag === 'exact') return ttScore;
      if (entry.flag === 'lower') alpha = Math.max(alpha, ttScore);
      if (entry.flag === 'upper') beta = Math.min(beta, ttScore);
      if (alpha >= beta) return ttScore;
    }

    const moves = orderedMoves(game.moves({ verbose: true }), ply, ttMove);
    if (!moves.length) return inCheck ? -MATE_SCORE + ply : 0;

    let bestScore = -Infinity;
    let bestMove = null;
    let moveIndex = 0;

    for (const move of moves) {
      const quiet = !move.captured && !move.promotion;
      game.move(move);
      let score;
      if (moveIndex === 0) {
        score = -negamax(game, depth - 1, qDepth, -beta, -alpha, ply + 1, weights);
      } else {
        let reduction = 0;
        if (depth >= 3 && moveIndex >= 4 && quiet && !inCheck && !move.san?.includes('+')) {
          reduction = moveIndex >= 10 && depth >= 5 ? 2 : 1;
        }
        score = -negamax(game, depth - 1 - reduction, qDepth, -alpha - 1, -alpha, ply + 1, weights);
        if (!searchTimedOut && reduction && score > alpha) {
          score = -negamax(game, depth - 1, qDepth, -alpha - 1, -alpha, ply + 1, weights);
        }
        if (!searchTimedOut && score > alpha && score < beta) {
          score = -negamax(game, depth - 1, qDepth, -beta, -alpha, ply + 1, weights);
        }
      }
      game.undo();
      if (searchTimedOut) return evaluateForSide(game, ply, weights);

      if (score > bestScore) { bestScore = score; bestMove = move; }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (quiet) {
          recordKiller(ply, move);
          recordHistory(move, depth);
        }
        break;
      }
      moveIndex++;
    }

    const flag = bestScore <= alphaOriginal ? 'upper' : bestScore >= betaOriginal ? 'lower' : 'exact';
    storeTT(key, depth, scoreToTable(bestScore, ply), flag, moveSig(bestMove));
    return bestScore;
  }

  function getPreviewKey(game, move) {
    if (typeof Chess !== 'function') return '';
    const scratch = new Chess();
    if (!scratch.load(game.fen())) return '';
    scratch.move(move);
    const fields = scratch.fen().trim().split(/\s+/);
    return `${fields[0]} ${fields[1]} ${fields[2]} ${fields[3]} ${fields[4] || '0'}`;
  }

  function inspectHistory(game) {
    const recentKeys = new Set();
    let previousOwnMove = null;
    if (typeof game.history !== 'function') return { recentKeys, previousOwnMove };
    const history = game.history({ verbose: true });
    const side = game.turn();
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].color === side) { previousOwnMove = history[i]; break; }
    }
    if (typeof Chess === 'function' && history.length) {
      const scratch = new Chess();
      history.forEach((move, index) => {
        scratch.move(move);
        if (index >= history.length - 8) {
          const fields = scratch.fen().trim().split(/\s+/);
          recentKeys.add(`${fields[0]} ${fields[1]} ${fields[2]} ${fields[3]} ${fields[4] || '0'}`);
        }
      });
    }
    return { recentKeys, previousOwnMove };
  }

  function scoreRootMoves(game, moves, depth, qDepth, previousScores, weights) {
    const entry = transpositionTable.get(getPositionKey(game));
    const ordered = orderedMoves([...moves], 0, entry?.bestMoveSig || '');
    if (previousScores?.size) {
      ordered.sort((a, b) => (previousScores.get(moveSig(b)) ?? -Infinity) - (previousScores.get(moveSig(a)) ?? -Infinity));
    }

    let alpha = -Infinity;
    const results = [];
    for (let i = 0; i < ordered.length; i++) {
      const move = ordered[i];
      game.move(move);
      let score;
      if (i === 0) {
        score = -negamax(game, depth - 1, qDepth, -Infinity, -alpha, 1, weights);
      } else {
        score = -negamax(game, depth - 1, qDepth, -alpha - 1, -alpha, 1, weights);
        if (!searchTimedOut && score > alpha) {
          score = -negamax(game, depth - 1, qDepth, -Infinity, -alpha, 1, weights);
        }
      }
      game.undo();
      if (searchTimedOut) break;
      results.push({ move, score });
      if (score > alpha) alpha = score;
    }
    results.sort((a, b) => b.score - a.score);
    if (results.length === moves.length && results.length) {
      storeTT(getPositionKey(game), depth, scoreToTable(results[0].score, 0), 'exact', moveSig(results[0].move));
    }
    return results;
  }

  function findMoveForElo(game, targetEloOrStyle) {
    if (!game || typeof game.moves !== 'function') return null;
    const profile = resolveStyleProfile(targetEloOrStyle);
    const legalMoves = game.moves({ verbose: true });
    if (!legalMoves.length) return null;
    if (legalMoves.length === 1) return legalMoves[0];

    const { recentKeys, previousOwnMove } = inspectHistory(game);
    searchDeadline = Date.now() + profile.timeMs;
    searchTimedOut = false;
    nodes = 0;
    let bestResults = [];
    let previousScores = null;

    for (let depth = 1; depth <= profile.maxDepth; depth++) {
      if (Date.now() >= searchDeadline) break;
      const results = scoreRootMoves(game, legalMoves, depth, profile.qDepth, previousScores, profile.weights);
      if (!searchTimedOut && results.length === legalMoves.length) {
        bestResults = results;
        previousScores = new Map(results.map((item) => [moveSig(item.move), item.score]));
      }
      if (searchTimedOut || results.length !== legalMoves.length) break;
    }
    if (!bestResults.length) return legalMoves[0];

    const scored = bestResults.map((item) => {
      const key = getPreviewKey(game, item.move);
      const repeats = Boolean(key && recentKeys.has(key));
      const bouncesBack = Boolean(
        previousOwnMove &&
        previousOwnMove.piece === item.move.piece &&
        previousOwnMove.from === item.move.to &&
        previousOwnMove.to === item.move.from &&
        !item.move.captured &&
        !item.move.promotion
      );
      return { ...item, repeats, bouncesBack };
    });

    if (Math.random() < profile.blunderChance && scored.length > 2) {
      const alternatives = scored.slice(1, Math.min(scored.length, 5)).filter((item) => !item.repeats && !item.bouncesBack);
      const pool = alternatives.length ? alternatives : scored.slice(1, Math.min(scored.length, 4));
      if (pool.length) return pool[Math.floor(Math.random() * pool.length)].move;
    }

    const bestScore = scored[0].score;
    const candidates = scored.filter((item) =>
      bestScore - item.score <= profile.noiseCp && !item.repeats && !item.bouncesBack
    );
    return (candidates[0] || scored[0]).move;
  }

  function calculateEloChange(playerElo, botElo, scoreResult) {
    const expected = 1 / (1 + Math.pow(10, (botElo - playerElo) / 400));
    const kFactor = playerElo < 1400 ? 32 : 24;
    return Math.round(kFactor * (scoreResult - expected));
  }

  function classifyMove(evalBefore, evalAfter, playerColor) {
    const diff = playerColor === 'w' ? evalAfter - evalBefore : evalBefore - evalAfter;
    if (diff <= -220) return { label: "?? Blunder", css: "blunder", msg: `Blunder (${(diff / 100).toFixed(1)}). You dropped material or missed a threat.` };
    if (diff <= -100) return { label: "?! Inaccuracy", css: "inaccuracy", msg: `Inaccuracy (${(diff / 100).toFixed(1)}). A stronger move was available.` };
    if (diff >= 80) return { label: "!! Great Move", css: "great", msg: `Great move! (+${(diff / 100).toFixed(1)}) You improved your position.` };
    return { label: "✓ Solid", css: "neutral", msg: "Solid move." };
  }

  return {
    PIECE_VALUES,
    BOT_STYLES,
    getEloProfile,
    clearTranspositionTable,
    evaluateBoard,
    findMoveForElo,
    calculateEloChange,
    classifyMove
  };
})();