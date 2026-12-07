// EloForge chess engine: iterative-deepening negamax with alpha-beta, a transposition
// table, principal-variation move ordering, killer/history heuristics, and quiescence.
const ChessEngine = (() => {
  const PIECE_VALUES = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 20000 };
  const MATE_SCORE = 100000;
  const MAX_PLY = 48;
  const MAX_QPLY = 14;
  const TT_MAX_SIZE = 100000;
  const transpositionTable = new Map();
  const killers = Array.from({ length: MAX_PLY }, () => [null, null]);
  const historyTable = new Map();

  let searchDeadline = 0;
  let searchTimedOut = false;
  let nodes = 0;

  function clearTranspositionTable() {
    transpositionTable.clear();
    historyTable.clear();
    for (let ply = 0; ply < killers.length; ply++) killers[ply] = [null, null];
  }

  function moveSig(move) {
    return move ? `${move.from}-${move.to}-${move.promotion || ''}` : '';
  }

  // Include the half-move clock: positions with different fifty-move draw status
  // must not share an exact transposition-table score.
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
      // Clear in batches rather than evicting one Map entry per node.
      const entries = Array.from(transpositionTable.entries());
      for (let i = 0; i < entries.length / 3; i++) transpositionTable.delete(entries[i][0]);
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
    const bonus = depth * depth * 16;
    historyTable.set(key, Math.min(30000, (historyTable.get(key) || 0) + bonus));
  }

  function moveOrderScore(move, ply, ttMoveSig) {
    const sig = moveSig(move);
    if (sig && sig === ttMoveSig) return 1_000_000;
    let score = 0;
    if (move.captured) {
      // MVV-LVA: prefer taking valuable pieces with the least valuable attacker.
      score += 100000 + PIECE_VALUES[move.captured] * 16 - PIECE_VALUES[move.piece];
    }
    if (move.promotion) score += 90000 + (PIECE_VALUES[move.promotion] || 0);
    if (move.san && move.san.includes('#')) score += 80000;
    else if (move.san && move.san.includes('+')) score += 600;
    if (!move.captured && !move.promotion && ply < MAX_PLY) {
      if (killers[ply][0] === sig) score += 70000;
      else if (killers[ply][1] === sig) score += 60000;
      score += historyScore(move);
    }
    return score;
  }

  function orderedMoves(game, moves, ply, ttMoveSig = '') {
    return moves.sort((a, b) => moveOrderScore(b, ply, ttMoveSig) - moveOrderScore(a, ply, ttMoveSig));
  }

  function isEndgameBoard(board) {
    let material = 0;
    for (const row of board) for (const piece of row) {
      if (piece && piece.type !== 'p' && piece.type !== 'k') material += PIECE_VALUES[piece.type];
    }
    return material <= 2600;
  }

  function evaluateBoard(game, ply = 0) {
    if (!game || typeof game.board !== 'function') return 0;
    if (game.in_checkmate()) return game.turn() === 'w' ? -MATE_SCORE + ply : MATE_SCORE - ply;
    if (game.in_draw() || game.in_stalemate() || game.in_threefold_repetition()) return 0;

    const board = game.board();
    const endgame = isEndgameBoard(board);
    const pawns = { w: Array(8).fill(0), b: Array(8).fill(0) };
    const pawnList = [];
    let bishops = { w: 0, b: 0 };
    let kings = { w: null, b: null };
    let score = 0;
    const center = (r, c) => 7 - Math.abs(3.5 - r) - Math.abs(3.5 - c);

    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      if (piece.type === 'p') {
        pawns[piece.color][c]++;
        pawnList.push({ r, c, color: piece.color });
      }
      if (piece.type === 'b') bishops[piece.color]++;
      if (piece.type === 'k') kings[piece.color] = { r, c };
    }

    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const white = piece.color === 'w';
      const forwardRank = white ? 7 - r : r;
      const positionalCenter = center(r, c);
      let value = PIECE_VALUES[piece.type];

      if (piece.type === 'p') {
        value += forwardRank * 7 + positionalCenter * 3;
        if (pawns[piece.color][c] > 1) value -= 16;
        const isolated = (c === 0 || pawns[piece.color][c - 1] === 0) &&
          (c === 7 || pawns[piece.color][c + 1] === 0);
        if (isolated) value -= 13;
      } else if (piece.type === 'n') {
        value += positionalCenter * 11;
      } else if (piece.type === 'b') {
        value += positionalCenter * 5;
      } else if (piece.type === 'q') {
        value += positionalCenter * 2;
      } else if (piece.type === 'r') {
        if (pawns[piece.color][c] === 0) value += pawns[white ? 'b' : 'w'][c] === 0 ? 20 : 10;
        if (forwardRank === 6) value += 12;
      } else if (piece.type === 'k') {
        // Keep the king sheltered in the middlegame; centralize it in the ending.
        value += endgame ? positionalCenter * 12 : -positionalCenter * 8;
        if (!endgame) {
          const shieldRow = white ? r - 1 : r + 1;
          if (shieldRow >= 0 && shieldRow < 8) {
            for (let dc = -1; dc <= 1; dc++) {
              const file = c + dc;
              if (file >= 0 && file < 8) {
                const shield = board[shieldRow][file];
                if (shield && shield.type === 'p' && shield.color === piece.color) value += 12;
              }
            }
          }
        }
      }
      score += white ? value : -value;
    }

    for (const pawn of pawnList) {
      const enemy = pawn.color === 'w' ? 'b' : 'w';
      let passed = true;
      for (let r = 0; r < 8 && passed; r++) {
        const ahead = pawn.color === 'w' ? r < pawn.r : r > pawn.r;
        if (!ahead) continue;
        for (let c = Math.max(0, pawn.c - 1); c <= Math.min(7, pawn.c + 1); c++) {
          const piece = board[r][c];
          if (piece && piece.color === enemy && piece.type === 'p') { passed = false; break; }
        }
      }
      if (passed) {
        const advance = pawn.color === 'w' ? 6 - pawn.r : pawn.r - 1;
        const bonus = Math.max(0, advance) ** 2 * 7 + 12;
        score += pawn.color === 'w' ? bonus : -bonus;
      }
    }

    if (bishops.w >= 2) score += 28;
    if (bishops.b >= 2) score -= 28;
    if (endgame && kings.w && kings.b) {
      const distance = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
      const whiteToMove = game.turn() === 'w';
      const strongerKing = whiteToMove ? kings.w : kings.b;
      const weakerKing = whiteToMove ? kings.b : kings.w;
      const materialLead = score > 250 ? 1 : score < -250 ? -1 : 0;
      if (materialLead) {
        const drive = (14 - distance(strongerKing, weakerKing)) * 4 + (7 - center(weakerKing.r, weakerKing.c)) * 6;
        score += materialLead * Math.max(0, drive);
      }
    }
    return score;
  }

  function evaluateForSideToMove(game, ply) {
    const whiteScore = evaluateBoard(game, ply);
    return game.turn() === 'w' ? whiteScore : -whiteScore;
  }

  function shouldStop() {
    nodes++;
    if ((nodes & 511) === 0 && Date.now() >= searchDeadline) searchTimedOut = true;
    return searchTimedOut;
  }

  function quiescence(game, alpha, beta, ply, qply = 0) {
    if (shouldStop()) return evaluateForSideToMove(game, ply);
    if (game.in_draw() || game.in_threefold_repetition()) return 0;
    if (ply >= MAX_PLY || qply >= MAX_QPLY) return evaluateForSideToMove(game, ply);

    const inCheck = game.in_check();
    let standPat = -Infinity;
    if (!inCheck) {
      standPat = evaluateForSideToMove(game, ply);
      if (standPat >= beta) return standPat;
      if (standPat > alpha) alpha = standPat;
    }

    let moves = game.moves({ verbose: true });
    if (moves.length === 0) return inCheck ? -MATE_SCORE + ply : 0;
    if (!inCheck) moves = moves.filter((move) => move.captured || move.promotion);
    orderedMoves(game, moves, ply);

    for (const move of moves) {
      game.move(move);
      const score = -quiescence(game, -beta, -alpha, ply + 1, qply + 1);
      game.undo();
      if (searchTimedOut) return alpha;
      if (score >= beta) return score;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function negamax(game, depth, alpha, beta, ply) {
    if (shouldStop()) return evaluateForSideToMove(game, ply);
    if (game.in_draw() || game.in_threefold_repetition()) return 0;
    if (ply >= MAX_PLY) return evaluateForSideToMove(game, ply);

    const inCheck = game.in_check();
    if (depth <= 0 && !inCheck) return quiescence(game, alpha, beta, ply);
    if (inCheck) depth++;

    const alphaOriginal = alpha;
    const betaOriginal = beta;
    const key = getPositionKey(game);
    const entry = transpositionTable.get(key);
    const ttMoveSig = entry ? entry.bestMoveSig : '';
    if (entry && entry.depth >= depth) {
      const ttScore = scoreFromTable(entry.score, ply);
      if (entry.flag === 'exact') return ttScore;
      if (entry.flag === 'lower' && ttScore > alpha) alpha = ttScore;
      else if (entry.flag === 'upper' && ttScore < beta) beta = ttScore;
      if (alpha >= beta) return ttScore;
    }

    const moves = orderedMoves(game, game.moves({ verbose: true }), ply, ttMoveSig);
    if (moves.length === 0) return inCheck ? -MATE_SCORE + ply : 0;

    let bestScore = -Infinity;
    let bestMove = null;
    for (const move of moves) {
      game.move(move);
      const score = -negamax(game, depth - 1, -beta, -alpha, ply + 1);
      game.undo();
      if (searchTimedOut) return bestScore === -Infinity ? evaluateForSideToMove(game, ply) : bestScore;

      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (!move.captured) {
          recordKiller(ply, move);
          recordHistory(move, depth);
        }
        break;
      }
    }

    let flag = 'exact';
    if (bestScore <= alphaOriginal) flag = 'upper';
    else if (bestScore >= betaOriginal) flag = 'lower';
    storeTT(key, depth, scoreToTable(bestScore, ply), flag, moveSig(bestMove));
    return bestScore;
  }

  function getEloProfile(elo) {
    const rating = Math.max(400, Math.min(2000, Number(elo) || 1200));
    if (rating < 750) return { maxDepth: 2, qDepth: 2, blunderChance: 0.14, noiseCp: 70, timeMs: 180, useBook: false };
    if (rating < 1050) return { maxDepth: 3, qDepth: 3, blunderChance: 0.05, noiseCp: 32, timeMs: 350, useBook: true };
    if (rating < 1350) return { maxDepth: 5, qDepth: 5, blunderChance: 0.015, noiseCp: 12, timeMs: 700, useBook: true };
    if (rating < 1650) return { maxDepth: 6, qDepth: 6, blunderChance: 0.003, noiseCp: 4, timeMs: 1100, useBook: true };
    return { maxDepth: 8, qDepth: 8, blunderChance: 0, noiseCp: 0, timeMs: 1800, useBook: true };
  }

  function scoreRootMoves(game, moves, depth, isWhite, previousScores) {
    const entry = transpositionTable.get(getPositionKey(game));
    const ttMoveSig = entry ? entry.bestMoveSig : '';
    const ordered = orderedMoves(game, [...moves], 0, ttMoveSig);
    if (previousScores && previousScores.length) {
      ordered.sort((a, b) => {
        const aPrev = previousScores.get(moveSig(a));
        const bPrev = previousScores.get(moveSig(b));
        return (bPrev ?? -Infinity) - (aPrev ?? -Infinity);
      });
      // Keep the TT move first after applying the previous-iteration ordering.
      if (ttMoveSig) ordered.sort((a, b) => Number(moveSig(b) === ttMoveSig) - Number(moveSig(a) === ttMoveSig));
    }

    let alpha = -Infinity;
    const beta = Infinity;
    const results = [];
    for (const move of ordered) {
      game.move(move);
      const score = -negamax(game, depth - 1, -beta, -alpha, 1);
      game.undo();
      if (searchTimedOut) break;
      results.push({ move, score });
      if (score > alpha) alpha = score;
    }
    results.sort((a, b) => b.score - a.score);
    if (results.length) {
      storeTT(getPositionKey(game), depth, scoreToTable(results[0].score, 0), 'exact', moveSig(results[0].move));
    }
    return results;
  }

  function inspectHistory(game) {
    if (typeof game.history !== 'function') return { recentKeys: new Set(), previousOwnMove: null };
    const history = game.history({ verbose: true });
    const recentKeys = new Set();
    let previousOwnMove = null;
    const side = game.turn();
    for (let i = history.length - 1; i >= 0; i--) {
      if (!previousOwnMove && history[i].color === side) previousOwnMove = history[i];
    }
    if (typeof Chess === 'function' && history.length) {
      const scratch = new Chess();
      history.forEach((move, index) => {
        scratch.move(move);
        if (index >= history.length - 8) recentKeys.add(getPositionKey(scratch));
      });
    }
    return { recentKeys, previousOwnMove };
  }

  function findMoveForElo(game, targetElo) {
    if (!game || typeof game.moves !== 'function') return null;
    const profile = getEloProfile(targetElo);
    const legalMoves = game.moves({ verbose: true });
    if (!legalMoves.length) return null;
    if (legalMoves.length === 1) return legalMoves[0];

    const { recentKeys, previousOwnMove } = inspectHistory(game);
    searchDeadline = Date.now() + profile.timeMs;
    searchTimedOut = false;
    nodes = 0;
    let bestResults = [];
    let priorScores = null;

    for (let depth = 1; depth <= profile.maxDepth; depth++) {
      if (Date.now() >= searchDeadline) break;
      const results = scoreRootMoves(game, legalMoves, depth, game.turn() === 'w', priorScores);
      if (results.length === legalMoves.length) {
        bestResults = results;
        priorScores = new Map(results.map((item) => [moveSig(item.move), item.score]));
      }
      if (searchTimedOut || results.length !== legalMoves.length) break;
    }

    if (!bestResults.length) {
      // Always return a legal move, even if the time budget expires immediately.
      return legalMoves[0];
    }

    const scored = bestResults.map((item) => {
      const resultGame = typeof Chess === 'function' ? new Chess(game.fen()) : null;
      if (resultGame) resultGame.move(item.move);
      const resultingKey = resultGame ? getPositionKey(resultGame) : '';
      const repeats = Boolean(resultingKey && recentKeys.has(resultingKey));
      const bouncesBack = Boolean(previousOwnMove && previousOwnMove.piece === item.move.piece &&
        previousOwnMove.from === item.move.to && previousOwnMove.to === item.move.from &&
        !item.move.captured && !item.move.promotion);
      return { ...item, repeats, bouncesBack };
    });

    if (Math.random() < profile.blunderChance && scored.length > 2) {
      const alternatives = scored.slice(1, Math.min(scored.length, 5)).filter((item) => !item.repeats && !item.bouncesBack);
      const pool = alternatives.length ? alternatives : scored.slice(1, Math.min(scored.length, 4));
      if (pool.length) return pool[Math.floor(Math.random() * pool.length)].move;
    }

    const bestScore = scored[0].score;
    const candidates = scored.filter((item) => bestScore - item.score <= profile.noiseCp && !item.repeats && !item.bouncesBack);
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
    getEloProfile,
    clearTranspositionTable,
    evaluateBoard,
    findMoveForElo,
    calculateEloChange,
    classifyMove
  };
})();
