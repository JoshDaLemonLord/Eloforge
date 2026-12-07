// EloForge Chess Engine — Strong Alpha-Beta Search
// Iterative deepening, transposition table, MVV-LVA ordering,
// killer/history heuristics, quiescence search, and Elo-scaled strength.
const ChessEngine = (() => {
  const PIECE_VALUES = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 20000 };
  const MATE_SCORE = 100000;
  const MAX_PLY = 48;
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
      const entries = Array.from(transpositionTable.keys());
      for (let i = 0; i < entries.length / 3; i++) transpositionTable.delete(entries[i]);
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
    historyTable.set(key, Math.min(30000, (historyTable.get(key) || 0) + depth * depth * 16));
  }

  function getEloProfile(elo) {
    const rating = Math.max(400, Math.min(2000, Number(elo) || 1200));
    if (rating < 750) return { maxDepth: 3, blunderChance: 0.14, noiseCp: 70, timeMs: 220, qDepth: 3, useBook: false };
    if (rating < 1050) return { maxDepth: 4, blunderChance: 0.05, noiseCp: 32, timeMs: 500, qDepth: 4, useBook: true };
    if (rating < 1350) return { maxDepth: 5, blunderChance: 0.015, noiseCp: 12, timeMs: 900, qDepth: 6, useBook: true };
    if (rating < 1650) return { maxDepth: 6, blunderChance: 0.003, noiseCp: 4, timeMs: 1400, qDepth: 8, useBook: true };
    return { maxDepth: 8, blunderChance: 0, noiseCp: 0, timeMs: 2200, qDepth: 10, useBook: true };
  }

  function isEndgameBoard(board) {
    let material = 0;
    for (const row of board) {
      for (const piece of row) {
        if (piece && piece.type !== 'p' && piece.type !== 'k') material += PIECE_VALUES[piece.type];
      }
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
    let score = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (!piece) continue;
        if (piece.type === 'p') { pawns[piece.color][c]++; pawnList.push({ r, c, color: piece.color }); }
        if (piece.type === 'b') bishops[piece.color]++;
        if (piece.type === 'k') kings[piece.color] = { r, c };
      }
    }

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (!piece) continue;
        const white = piece.color === 'w';
        const advance = white ? 7 - r : r;
        const centerDistance = 7 - Math.abs(3.5 - r) - Math.abs(3.5 - c);
        let value = PIECE_VALUES[piece.type];

        if (piece.type === 'p') {
          value += advance * 7 + centerDistance * 3;
          if (pawns[piece.color][c] > 1) value -= 16;
          const isolated = (c === 0 || !pawns[piece.color][c - 1]) &&
            (c === 7 || !pawns[piece.color][c + 1]);
          if (isolated) value -= 13;
        } else if (piece.type === 'n') value += centerDistance * 11;
        else if (piece.type === 'b') value += centerDistance * 5;
        else if (piece.type === 'q') value += centerDistance * 2;
        else if (piece.type === 'r') {
          if (pawns[piece.color][c] === 0) value += pawns[white ? 'b' : 'w'][c] === 0 ? 20 : 10;
          if (advance === 6) value += 12;
        } else if (piece.type === 'k') {
          value += endgame ? centerDistance * 12 : -centerDistance * 8;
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
    }

    for (const pawn of pawnList) {
      const enemy = pawn.color === 'w' ? 'b' : 'w';
      let passed = true;
      for (let r = 0; r < 8 && passed; r++) {
        const ahead = pawn.color === 'w' ? r < pawn.r : r > pawn.r;
        if (!ahead) continue;
        for (let c = Math.max(0, pawn.c - 1); c <= Math.min(7, pawn.c + 1); c++) {
          if (board[r][c]?.color === enemy && board[r][c]?.type === 'p') passed = false;
        }
      }
      if (passed) {
        const advance = pawn.color === 'w' ? 6 - pawn.r : pawn.r - 1;
        const bonus = advance * advance * 7 + 12;
        score += pawn.color === 'w' ? bonus : -bonus;
      }
    }

    if (bishops.w >= 2) score += 28;
    if (bishops.b >= 2) score -= 28;

    if (endgame && kings.w && kings.b) {
      const distance = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
      const pawnDelta = pawns.w.reduce((a, b) => a + b, 0) - pawns.b.reduce((a, b) => a + b, 0);
      if (pawnDelta !== 0) {
        const strongKing = pawnDelta > 0 ? kings.w : kings.b;
        const weakKing = pawnDelta > 0 ? kings.b : kings.w;
        const drive = (14 - distance(strongKing, weakKing)) * 4;
        score += pawnDelta > 0 ? drive : -drive;
      }
    }
    return score;
  }

  function evaluateForSide(game, ply) {
    const whiteScore = evaluateBoard(game, ply);
    return game.turn() === 'w' ? whiteScore : -whiteScore;
  }

  function moveOrderScore(move, ply, ttMove) {
    const sig = moveSig(move);
    if (sig === ttMove) return 1000000;
    let score = 0;
    if (move.captured) score += 100000 + PIECE_VALUES[move.captured] * 16 - PIECE_VALUES[move.piece];
    if (move.promotion) score += 90000 + PIECE_VALUES[move.promotion];
    if (move.san?.includes('#')) score += 80000;
    else if (move.san?.includes('+')) score += 600;
    if (!move.captured && !move.promotion && ply < MAX_PLY) {
      if (killers[ply][0] === sig) score += 70000;
      else if (killers[ply][1] === sig) score += 60000;
      score += historyScore(move);
    }
    return score;
  }

  function orderedMoves(game, moves, ply, ttMove = '') {
    return moves.sort((a, b) => moveOrderScore(b, ply, ttMove) - moveOrderScore(a, ply, ttMove));
  }

  function shouldStop() {
    nodes++;
    if ((nodes & 511) === 0 && Date.now() >= searchDeadline) searchTimedOut = true;
    return searchTimedOut;
  }

  function quiescence(game, alpha, beta, ply, qDepth) {
    if (shouldStop()) return evaluateForSide(game, ply);
    if (game.in_draw() || game.in_threefold_repetition()) return 0;
    if (ply >= MAX_PLY || qDepth <= 0) return evaluateForSide(game, ply);

    if (!game.in_check()) {
      const standPat = evaluateForSide(game, ply);
      if (standPat >= beta) return standPat;
      if (standPat > alpha) alpha = standPat;
    }

    let moves = game.moves({ verbose: true });
    if (!moves.length) return game.in_check() ? -MATE_SCORE + ply : 0;
    if (!game.in_check()) moves = moves.filter((move) => move.captured || move.promotion);
    orderedMoves(game, moves, ply);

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

    const moves = orderedMoves(game, game.moves({ verbose: true }), ply, ttMove);
    if (!moves.length) return inCheck ? -MATE_SCORE + ply : 0;

    let bestScore = -Infinity;
    let bestMove = null;
    for (const move of moves) {
      game.move(move);
      const score = -negamax(game, depth - 1, qDepth - (move.captured ? 0 : 1), -beta, -alpha, ply + 1);
      game.undo();
      if (searchTimedOut) return evaluateForSide(game, ply);

      if (score > bestScore) { bestScore = score; bestMove = move; }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (!move.captured && !move.promotion) {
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
    const ttMove = entry?.bestMoveSig || '';
    const ordered = orderedMoves(game, [...moves], 0, ttMove);

    if (previousScores?.size) {
      ordered.sort((a, b) => (previousScores.get(moveSig(b)) ?? -Infinity) - (previousScores.get(moveSig(a)) ?? -Infinity));
    }

    let alpha = -Infinity;
    const results = [];
    for (const move of ordered) {
      game.move(move);
      const score = -negamax(game, depth - 1, qDepth, -Infinity, -alpha, 1);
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

    for (let depth = 1; depth <= profile.maxDepth; depth++) {
      if (Date.now() >= searchDeadline) break;
      const results = scoreRootMoves(game, legalMoves, depth, profile.qDepth, previousScores);
      if (results.length === legalMoves.length) {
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
