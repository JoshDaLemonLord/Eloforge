// EloForge Chess Engine — iterative-deepening PVS search with a bounded transposition table.
// Runs against chess.js 0.10's public API; no build step or external engine is required.
const ChessEngine = (() => {
  const PIECE_VALUES = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 20000 };
  const MATE_SCORE = 100000;
  const MAX_PLY = 64;
  const TT_MAX_SIZE = 120000;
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

  function getPositionKey(game) {
    const fields = game.fen().trim().split(/\s+/);
    // Include the reversible-move counter so a position near the 50-move rule is not
    // confused with an otherwise identical position earlier in the game.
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
      // Delete a small batch rather than allocating and scanning the whole table.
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
    // Gravity-style update prevents history scores growing without bound.
    const old = historyTable.get(key) || 0;
    historyTable.set(key, Math.max(-30000, Math.min(30000, old + depth * depth * 24 - old * Math.abs(depth * depth * 24) / 30000)));
  }

  function getEloProfile(elo) {
    const rating = Math.max(400, Math.min(3200, Number(elo) || 1200));
    if (rating < 750) return { maxDepth: 3, blunderChance: 0.12, noiseCp: 65, timeMs: 220, qDepth: 4, useBook: false };
    if (rating < 1050) return { maxDepth: 4, blunderChance: 0.04, noiseCp: 28, timeMs: 450, qDepth: 5, useBook: true };
    if (rating < 1350) return { maxDepth: 6, blunderChance: 0.01, noiseCp: 10, timeMs: 800, qDepth: 7, useBook: true };
    if (rating < 1650) return { maxDepth: 8, blunderChance: 0.002, noiseCp: 3, timeMs: 1300, qDepth: 9, useBook: true };
    if (rating < 2100) return { maxDepth: 11, blunderChance: 0, noiseCp: 0, timeMs: 2200, qDepth: 11, useBook: true };
    return { maxDepth: 14, blunderChance: 0, noiseCp: 0, timeMs: 3000, qDepth: 12, useBook: true };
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
    const bishops = { w: 0, b: 0 };
    const kings = { w: null, b: null };
    let totalMaterial = 0;
    let score = 0;

    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      if (piece.type === 'p') { pawns[piece.color][c]++; pawnList.push({ r, c, color: piece.color }); }
      if (piece.type === 'b') bishops[piece.color]++;
      if (piece.type === 'k') kings[piece.color] = { r, c };
      if (piece.type !== 'p' && piece.type !== 'k') totalMaterial += PIECE_VALUES[piece.type];
    }

    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const white = piece.color === 'w';
      const sign = white ? 1 : -1;
      const advance = white ? 7 - r : r;
      const center = 7 - Math.abs(3.5 - r) - Math.abs(3.5 - c);
      let value = PIECE_VALUES[piece.type];

      if (piece.type === 'p') {
        value += advance * 8 + center * 3;
        if (pawns[piece.color][c] > 1) value -= 18;
        const isolated = (c === 0 || !pawns[piece.color][c - 1]) &&
          (c === 7 || !pawns[piece.color][c + 1]);
        if (isolated) value -= 14;
        const enemy = white ? 'b' : 'w';
        let supported = false;
        for (const dc of [-1, 1]) {
          const supportFile = c + dc;
          const supportRank = r + (white ? 1 : -1);
          if (supportFile >= 0 && supportFile < 8 && supportRank >= 0 && supportRank < 8 &&
              board[supportRank][supportFile]?.type === 'p' && board[supportRank][supportFile]?.color === piece.color) supported = true;
        }
        if (supported) value += 7;
        // Passed-pawn bonuses are added separately with a stronger endgame scale.
      } else if (piece.type === 'n') value += center * 12;
      else if (piece.type === 'b') value += center * 6;
      else if (piece.type === 'q') value += center * 2;
      else if (piece.type === 'r') {
        if (pawns[piece.color][c] === 0) value += pawns[white ? 'b' : 'w'][c] === 0 ? 24 : 12;
        if (advance === 6) value += 16;
      } else if (piece.type === 'k') {
        value += endgame ? center * 13 : -center * 10;
        if (!endgame) {
          const shieldRow = white ? r - 1 : r + 1;
          if (shieldRow >= 0 && shieldRow < 8) for (let dc = -1; dc <= 1; dc++) {
            const file = c + dc;
            if (file >= 0 && file < 8) {
              const shield = board[shieldRow][file];
              if (shield?.type === 'p' && shield.color === piece.color) value += 14;
            }
          }
        }
      }
      score += sign * value;
    }

    for (const pawn of pawnList) {
      const enemy = pawn.color === 'w' ? 'b' : 'w';
      let passed = true;
      for (let r = 0; r < 8 && passed; r++) {
        const ahead = pawn.color === 'w' ? r < pawn.r : r > pawn.r;
        if (!ahead) continue;
        for (let c = Math.max(0, pawn.c - 1); c <= Math.min(7, pawn.c + 1); c++) {
          if (board[r][c]?.color === enemy && board[r][c]?.type === 'p') { passed = false; break; }
        }
      }
      if (passed) {
        const advance = pawn.color === 'w' ? 6 - pawn.r : pawn.r - 1;
        const bonus = Math.max(0, advance) ** 2 * (endgame ? 12 : 7) + 12;
        score += pawn.color === 'w' ? bonus : -bonus;
      }
    }

    if (bishops.w >= 2) score += 32;
    if (bishops.b >= 2) score -= 32;
    if (endgame && kings.w && kings.b) {
      const distance = Math.abs(kings.w.r - kings.b.r) + Math.abs(kings.w.c - kings.b.c);
      const pawnDelta = pawns.w.reduce((a, b) => a + b, 0) - pawns.b.reduce((a, b) => a + b, 0);
      if (pawnDelta !== 0) score += Math.sign(pawnDelta) * (14 - distance) * 5;
      // Encourage the stronger side's king to approach the opposing king in won endings.
      if (totalMaterial < 1400) score += (7 - distance) * Math.sign(score || 1) * 3;
    }
    return score;
  }

  function evaluateForSide(game, ply) {
    const whiteScore = evaluateBoard(game, ply);
    return game.turn() === 'w' ? whiteScore : -whiteScore;
  }

  function moveOrderScore(move, ply, ttMove) {
    const sig = moveSig(move);
    if (sig === ttMove) return 2000000;
    let score = 0;
    if (move.captured) score += 100000 + (PIECE_VALUES[move.captured] || 0) * 16 - PIECE_VALUES[move.piece];
    if (move.promotion) score += 90000 + (PIECE_VALUES[move.promotion] || 0);
    if (move.san?.includes('#')) score += 80000;
    else if (move.san?.includes('+')) score += 700;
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

  function quiescence(game, alpha, beta, ply, qDepth) {
    if (shouldStop()) return evaluateForSide(game, ply);
    if (game.in_draw() || game.in_threefold_repetition()) return 0;
    if (ply >= MAX_PLY) return evaluateForSide(game, ply);

    const inCheck = game.in_check();
    if (!inCheck) {
      const standPat = evaluateForSide(game, ply);
      if (standPat >= beta) return standPat;
      if (standPat > alpha) alpha = standPat;
      if (qDepth <= 0) return alpha;
    }

    // When checked, search every legal evasion even if the nominal quiescence budget
    // is exhausted; returning a static score while in check causes tactical blunders.
    let moves = game.moves({ verbose: true });
    if (!moves.length) return inCheck ? -MATE_SCORE + ply : 0;
    if (!inCheck) moves = moves.filter((move) => move.captured || move.promotion);
    orderedMoves(moves, ply);

    for (const move of moves) {
      game.move(move);
      const score = -quiescence(game, -beta, -alpha, ply + 1, qDepth - 1);
      game.undo();
      if (searchTimedOut) return alpha;
      if (score >= beta) return score;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function negamax(game, depth, qDepth, alpha, beta, ply) {
    if (shouldStop()) return evaluateForSide(game, ply);
    if (game.in_draw() || game.in_threefold_repetition()) return 0;
    if (ply >= MAX_PLY) return evaluateForSide(game, ply);

    const inCheck = game.in_check();
    if (inCheck) depth++;
    if (depth <= 0) return quiescence(game, alpha, beta, ply, qDepth);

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
        score = -negamax(game, depth - 1, qDepth, -beta, -alpha, ply + 1);
      } else {
        // Principal-variation search: cheaply test later moves, then fully re-search
        // only when one appears capable of improving the current best line.
        let reduction = 0;
        if (depth >= 3 && moveIndex >= 4 && quiet && !inCheck && !move.san?.includes('+')) {
          reduction = moveIndex >= 10 && depth >= 5 ? 2 : 1;
        }
        score = -negamax(game, depth - 1 - reduction, qDepth, -alpha - 1, -alpha, ply + 1);
        if (!searchTimedOut && reduction && score > alpha) {
          score = -negamax(game, depth - 1, qDepth, -alpha - 1, -alpha, ply + 1);
        }
        if (!searchTimedOut && score > alpha && score < beta) {
          score = -negamax(game, depth - 1, qDepth, -beta, -alpha, ply + 1);
        }
      }
      game.undo();
      if (searchTimedOut) return evaluateForSide(game, ply);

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

  function scoreRootMoves(game, moves, depth, qDepth, previousScores) {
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
        score = -negamax(game, depth - 1, qDepth, -Infinity, -alpha, 1);
      } else {
        score = -negamax(game, depth - 1, qDepth, -alpha - 1, -alpha, 1);
        if (!searchTimedOut && score > alpha) score = -negamax(game, depth - 1, qDepth, -Infinity, -alpha, 1);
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
    let previousScores = null;

    // Only keep fully completed iterations. A timeout can never replace a good move
    // with an arbitrary partial-search result.
    for (let depth = 1; depth <= profile.maxDepth; depth++) {
      if (Date.now() >= searchDeadline) break;
      const results = scoreRootMoves(game, legalMoves, depth, profile.qDepth, previousScores);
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

  return { PIECE_VALUES, getEloProfile, clearTranspositionTable, evaluateBoard, findMoveForElo, calculateEloChange, classifyMove };
})();
