import {
  BOARD_SIZE,
  type AIDifficulty,
  type Board,
  type Player,
  type Position,
} from '../types/game';
import { AI_DIFFICULTY_CONFIGS, type AIDifficultyConfig } from './aiDifficulty';
import {
  CELL_COUNT,
  EMPTY,
  SCORE,
  analyzeMoveThreat,
  countStones,
  evaluateFlatBoard,
  findImmediateWinningMove,
  getCandidateMoves,
  indexToPos,
  isWinAtFlat,
  opponentCode,
  playerToCode,
  toFlatBoard,
} from './aiEvaluation';

// Deterministic xorshift32 Zobrist hash table (dual 32-bit keys for low collision)
const ZOBRIST_HI = new Uint32Array(CELL_COUNT * 3);
const ZOBRIST_LO = new Uint32Array(CELL_COUNT * 3);
(() => {
  let seed = 0x9e3779b9;
  const nextRand = (): number => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed >>> 0;
  };
  for (let i = 0; i < CELL_COUNT * 3; i++) {
    ZOBRIST_HI[i] = nextRand();
    ZOBRIST_LO[i] = nextRand();
  }
})();

const TT_EXACT = 0;
const TT_LOWER = 1;
const TT_UPPER = 2;
const TT_MAX_ENTRIES = 200_000;

interface TTEntry {
  depth: number;
  flag: number;
  score: number;
  bestMove: number;
}

interface SearchContext {
  flat: Uint8Array;
  rootPlayer: number;
  config: AIDifficultyConfig;
  deadline: number;
  timedOut: boolean;
  nodes: number;
  hashHi: number;
  hashLo: number;
  tt: Map<string, TTEntry>;
  killers: number[][];
}

function computeZobrist(flat: Uint8Array): { hi: number; lo: number } {
  let hi = 0;
  let lo = 0;
  for (let i = 0; i < CELL_COUNT; i++) {
    const v = flat[i];
    if (v !== EMPTY) {
      const k = i * 3 + v;
      hi = (hi ^ ZOBRIST_HI[k]) >>> 0;
      lo = (lo ^ ZOBRIST_LO[k]) >>> 0;
    }
  }
  return { hi, lo };
}

function makeMoveInPlace(ctx: SearchContext, idx: number, player: number): void {
  ctx.flat[idx] = player;
  const k = idx * 3 + player;
  ctx.hashHi = (ctx.hashHi ^ ZOBRIST_HI[k]) >>> 0;
  ctx.hashLo = (ctx.hashLo ^ ZOBRIST_LO[k]) >>> 0;
}

function unmakeMoveInPlace(ctx: SearchContext, idx: number, player: number): void {
  ctx.flat[idx] = EMPTY;
  const k = idx * 3 + player;
  ctx.hashHi = (ctx.hashHi ^ ZOBRIST_HI[k]) >>> 0;
  ctx.hashLo = (ctx.hashLo ^ ZOBRIST_LO[k]) >>> 0;
}

function getTTKey(hi: number, lo: number, sideToMove: number): string {
  return `${hi}_${lo}_${sideToMove}`;
}

function recordKiller(killers: number[][], ply: number, move: number): void {
  const row = killers[ply];
  if (!row) return;
  if (row[0] !== move) {
    row[1] = row[0];
    row[0] = move;
  }
}

function isTimeUp(ctx: SearchContext): boolean {
  if (ctx.timedOut) return true;
  if ((ctx.nodes & 511) === 0 && Date.now() >= ctx.deadline) {
    ctx.timedOut = true;
    return true;
  }
  return false;
}

function pickOpeningMove(flat: Uint8Array, stoneCount: number): number {
  const center = Math.floor(BOARD_SIZE / 2);
  const centerIdx = center * BOARD_SIZE + center;
  if (stoneCount === 0 || flat[centerIdx] === EMPTY) {
    // If center is empty on move 1, take center
    if (stoneCount === 0) return centerIdx;
    if (stoneCount === 1) {
      // Find opponent stone and play diagonally/orthogonally toward center
      return centerIdx;
    }
  }

  // Center is occupied on move 1 -> play adjacent diagonally toward board middle
  const offsets = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const validNeighbors: number[] = [];
  for (const [dr, dc] of offsets) {
    const r = center + dr;
    const c = center + dc;
    const idx = r * BOARD_SIZE + c;
    if (flat[idx] === EMPTY) validNeighbors.push(idx);
  }
  if (validNeighbors.length > 0) {
    return validNeighbors[Math.floor(Math.random() * Math.min(4, validNeighbors.length))];
  }
  return -1;
}

/**
 * Easy AI:
 * - Always takes immediate winning move.
 * - Always blocks opponent's immediate winning move.
 * - Otherwise uses shallow heuristic (low defense weight, no lookahead tree)
 *   and picks with weighted randomness from the top candidate pool.
 */
function pickEasyMove(
  flat: Uint8Array,
  aiCode: number,
  config: AIDifficultyConfig
): number {
  const oppCode = opponentCode(aiCode);

  const immediateWin = findImmediateWinningMove(flat, aiCode);
  if (immediateWin !== -1) return immediateWin;

  const immediateBlock = findImmediateWinningMove(flat, oppCode);
  if (immediateBlock !== -1) return immediateBlock;

  const candidates = getCandidateMoves(
    flat,
    aiCode,
    config.rootCandidates,
    config.defenseWeight,
    2
  );
  if (candidates.length === 0) return -1;

  const poolSize = Math.min(config.topRandomPool, candidates.length);
  const pool = candidates.slice(0, poolSize);

  // Soft weighted choice favoring earlier (higher-scoring) moves but allowing beginner-friendly mistakes
  const weights = pool.map((_, i) => Math.max(1, poolSize - i + 1));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  let pick = Math.random() * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    pick -= weights[i];
    if (pick <= 0) {
      return pool[i].idx;
    }
  }
  return pool[0].idx;
}

/**
 * Finds forcing moves (dead four, live four, or immediate win) for VCF search.
 */
function findForcingMoves(flat: Uint8Array, player: number): number[] {
  const moves: Array<{ idx: number; priority: number }> = [];
  const radius = 2;
  const seen = new Uint8Array(CELL_COUNT);

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (flat[r * BOARD_SIZE + c] !== player) continue;
      const rMin = Math.max(0, r - radius);
      const rMax = Math.min(BOARD_SIZE - 1, r + radius);
      const cMin = Math.max(0, c - radius);
      const cMax = Math.min(BOARD_SIZE - 1, c + radius);

      for (let nr = rMin; nr <= rMax; nr++) {
        const offset = nr * BOARD_SIZE;
        for (let nc = cMin; nc <= cMax; nc++) {
          const idx = offset + nc;
          if (seen[idx] || flat[idx] !== EMPTY) continue;
          seen[idx] = 1;
          const threat = analyzeMoveThreat(flat, idx, player);
          if (threat.isWin) {
            return [idx];
          }
          if (threat.liveFours > 0 || threat.deadFours > 0) {
            moves.push({
              idx,
              priority: threat.liveFours > 0 ? 3 : threat.deadFours >= 2 ? 2 : 1,
            });
          }
        }
      }
    }
  }

  moves.sort((a, b) => b.priority - a.priority);
  return moves.slice(0, 6).map((m) => m.idx);
}

/**
 * Victory by Continuous Fours (VCF) solver.
 * Returns a winning forcing move if `attacker` has a forced sequence of fours.
 */
function findVCFMove(
  flat: Uint8Array,
  attacker: number,
  maxDepth: number,
  deadline: number
): number {
  const defender = opponentCode(attacker);

  const search = (depth: number): boolean => {
    if (Date.now() >= deadline) return false;
    if (depth <= 0) return false;

    const forcing = findForcingMoves(flat, attacker);
    for (const move of forcing) {
      flat[move] = attacker;
      if (isWinAtFlat(flat, move, attacker)) {
        flat[move] = EMPTY;
        return true;
      }

      // Check how many immediate win replies attacker now threatens
      let threatCount = 0;
      let blockIdx = -1;
      for (let i = 0; i < CELL_COUNT; i++) {
        if (flat[i] !== EMPTY) continue;
        flat[i] = attacker;
        const w = isWinAtFlat(flat, i, attacker);
        flat[i] = EMPTY;
        if (w) {
          threatCount++;
          blockIdx = i;
          if (threatCount >= 2) break;
        }
      }

      if (threatCount >= 2) {
        // Unstoppable live four or double dead four!
        flat[move] = EMPTY;
        return true;
      }

      if (threatCount === 1 && blockIdx !== -1) {
        // Opponent must block at blockIdx (unless opponent wins immediately with blockIdx)
        flat[blockIdx] = defender;
        if (isWinAtFlat(flat, blockIdx, defender)) {
          flat[blockIdx] = EMPTY;
          flat[move] = EMPTY;
          continue;
        }
        const won = search(depth - 2);
        flat[blockIdx] = EMPTY;
        flat[move] = EMPTY;
        if (won) return true;
        continue;
      }

      flat[move] = EMPTY;
    }

    return false;
  };

  const rootForcing = findForcingMoves(flat, attacker);
  for (const move of rootForcing) {
    if (Date.now() >= deadline) break;
    flat[move] = attacker;
    if (isWinAtFlat(flat, move, attacker)) {
      flat[move] = EMPTY;
      return move;
    }

    let threatCount = 0;
    let blockIdx = -1;
    for (let i = 0; i < CELL_COUNT; i++) {
      if (flat[i] !== EMPTY) continue;
      flat[i] = attacker;
      const w = isWinAtFlat(flat, i, attacker);
      flat[i] = EMPTY;
      if (w) {
        threatCount++;
        blockIdx = i;
        if (threatCount >= 2) break;
      }
    }

    if (threatCount >= 2) {
      flat[move] = EMPTY;
      return move;
    }

    if (threatCount === 1 && blockIdx !== -1) {
      flat[blockIdx] = defender;
      const oppWins = isWinAtFlat(flat, blockIdx, defender);
      const forcedWin = !oppWins && search(maxDepth - 2);
      flat[blockIdx] = EMPTY;
      flat[move] = EMPTY;
      if (forcedWin) return move;
      continue;
    }

    flat[move] = EMPTY;
  }

  return -1;
}

function alphaBeta(
  ctx: SearchContext,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  sideToMove: number
): number {
  ctx.nodes++;
  if (isTimeUp(ctx)) {
    return evaluateFlatBoard(ctx.flat, ctx.rootPlayer, sideToMove);
  }

  const origAlpha = alpha;
  const opp = opponentCode(sideToMove);
  const isMaximizing = sideToMove === ctx.rootPlayer;

  // Immediate win check at any node prevents horizon blunders
  const immediateWin = findImmediateWinningMove(ctx.flat, sideToMove);
  if (immediateWin !== -1) {
    const score = SCORE.FIVE - ply * 1000;
    return isMaximizing ? score : -score;
  }

  const ttKey = ctx.config.useTranspositionTable
    ? getTTKey(ctx.hashHi, ctx.hashLo, sideToMove)
    : '';
  let ttBestMove = -1;

  if (ctx.config.useTranspositionTable) {
    const entry = ctx.tt.get(ttKey);
    if (entry) {
      ttBestMove = entry.bestMove;
      if (entry.depth >= depth) {
        if (entry.flag === TT_EXACT) return entry.score;
        if (entry.flag === TT_LOWER) alpha = Math.max(alpha, entry.score);
        else if (entry.flag === TT_UPPER) beta = Math.min(beta, entry.score);
        if (alpha >= beta) return entry.score;
      }
    }
  }

  if (depth <= 0) {
    return evaluateFlatBoard(ctx.flat, ctx.rootPlayer, sideToMove);
  }

  // Forced single reply if opponent threatens immediate win
  const oppWin = findImmediateWinningMove(ctx.flat, opp);
  let orderedMoves: number[];

  if (oppWin !== -1) {
    orderedMoves = [oppWin];
  } else {
    const maxCandidates =
      ply === 0 ? ctx.config.rootCandidates : ctx.config.innerCandidates;
    const candidates = getCandidateMoves(
      ctx.flat,
      sideToMove,
      maxCandidates,
      ctx.config.defenseWeight,
      2
    );

    if (candidates.length === 0) {
      return 0;
    }

    const killers = ctx.killers[ply] ?? [];
    candidates.sort((a, b) => {
      const aBoost =
        (a.idx === ttBestMove ? 1e12 : 0) +
        (killers.includes(a.idx) ? 1e7 : 0);
      const bBoost =
        (b.idx === ttBestMove ? 1e12 : 0) +
        (killers.includes(b.idx) ? 1e7 : 0);
      return b.combined + bBoost - (a.combined + aBoost);
    });

    orderedMoves = candidates.map((c) => c.idx);
  }

  let bestMove = orderedMoves[0];
  let bestScore = isMaximizing ? -Infinity : Infinity;

  for (let i = 0; i < orderedMoves.length; i++) {
    const move = orderedMoves[i];
    if (ctx.flat[move] !== EMPTY) continue;

    makeMoveInPlace(ctx, move, sideToMove);

    let score: number;
    if (isWinAtFlat(ctx.flat, move, sideToMove)) {
      const winScore = SCORE.FIVE - (ply + 1) * 1000;
      score = isMaximizing ? winScore : -winScore;
    } else {
      score = alphaBeta(ctx, depth - 1, ply + 1, alpha, beta, opp);
    }

    unmakeMoveInPlace(ctx, move, sideToMove);

    if (ctx.timedOut) {
      return bestScore === Infinity || bestScore === -Infinity
        ? evaluateFlatBoard(ctx.flat, ctx.rootPlayer, sideToMove)
        : bestScore;
    }

    if (isMaximizing) {
      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        recordKiller(ctx.killers, ply, move);
        break;
      }
    } else {
      if (score < bestScore) {
        bestScore = score;
        bestMove = move;
      }
      if (score < beta) beta = score;
      if (alpha >= beta) {
        recordKiller(ctx.killers, ply, move);
        break;
      }
    }
  }

  if (ctx.config.useTranspositionTable && !ctx.timedOut) {
    if (ctx.tt.size >= TT_MAX_ENTRIES) {
      ctx.tt.clear();
    }
    let flag = TT_EXACT;
    if (bestScore <= origAlpha) flag = TT_UPPER;
    else if (bestScore >= beta) flag = TT_LOWER;
    ctx.tt.set(ttKey, { depth, flag, score: bestScore, bestMove });
  }

  return bestScore;
}

function searchRoot(
  ctx: SearchContext,
  depth: number,
  rootCandidates: number[]
): { bestMove: number; bestScore: number; completed: boolean } {
  const opp = opponentCode(ctx.rootPlayer);
  let alpha = -Infinity;
  const beta = Infinity;
  let bestMove = rootCandidates[0];
  let bestScore = -Infinity;

  for (let i = 0; i < rootCandidates.length; i++) {
    const move = rootCandidates[i];
    if (ctx.flat[move] !== EMPTY) continue;

    makeMoveInPlace(ctx, move, ctx.rootPlayer);
    const score = isWinAtFlat(ctx.flat, move, ctx.rootPlayer)
      ? SCORE.FIVE
      : alphaBeta(ctx, depth - 1, 1, alpha, beta, opp);
    unmakeMoveInPlace(ctx, move, ctx.rootPlayer);

    if (ctx.timedOut) {
      return { bestMove, bestScore, completed: false };
    }

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
    if (score > alpha) {
      alpha = score;
    }
  }

  return { bestMove, bestScore, completed: true };
}

function findFirstEmpty(flat: Uint8Array): number {
  for (let i = 0; i < CELL_COUNT; i++) {
    if (flat[i] === EMPTY) return i;
  }
  return -1;
}

/**
 * Main AI entry point. Always returns a legal empty Position if any empty cell remains,
 * or null if the board is completely full.
 */
export function getAIMove(
  board: Board,
  aiPlayer: Player,
  difficulty: AIDifficulty
): Position | null {
  const flat = toFlatBoard(board);
  const stoneCount = countStones(flat);
  if (stoneCount >= CELL_COUNT) {
    return null;
  }

  const aiCode = playerToCode(aiPlayer);
  const oppCode = opponentCode(aiCode);
  const config = AI_DIFFICULTY_CONFIGS[difficulty];

  // Fast opening book on empty or 1-stone boards
  if (stoneCount <= 1) {
    const openIdx = pickOpeningMove(flat, stoneCount);
    if (openIdx !== -1 && flat[openIdx] === EMPTY) {
      return indexToPos(openIdx);
    }
  }

  // Easy mode: dedicated shallow tactical play
  if (difficulty === 'easy') {
    const idx = pickEasyMove(flat, aiCode, config);
    const fallback = idx !== -1 && flat[idx] === EMPTY ? idx : findFirstEmpty(flat);
    return fallback !== -1 ? indexToPos(fallback) : null;
  }

  // 1. Always take an immediate winning move
  const winMove = findImmediateWinningMove(flat, aiCode);
  if (winMove !== -1) {
    return indexToPos(winMove);
  }

  // 2. Always block opponent's immediate winning move
  const blockMove = findImmediateWinningMove(flat, oppCode);
  if (blockMove !== -1) {
    return indexToPos(blockMove);
  }

  const startTime = Date.now();
  const candidates = getCandidateMoves(
    flat,
    aiCode,
    config.rootCandidates,
    config.defenseWeight,
    2
  );
  if (candidates.length === 0) {
    const fallback = findFirstEmpty(flat);
    return fallback !== -1 ? indexToPos(fallback) : null;
  }

  // Immediate unstoppable live-four / fork creation
  const winningFork = candidates.find(
    (c) =>
      c.attack.liveFours > 0 ||
      c.attack.deadFours >= 2 ||
      (c.attack.deadFours >= 1 && c.attack.liveThrees >= 1)
  );
  if (winningFork) {
    return indexToPos(winningFork.idx);
  }

  // 3. Hard mode VCF tactical search (find forced win or block opponent's forced four chain)
  if (config.useVCF) {
    const vcfDeadline = startTime + config.vcfTimeBudgetMs;
    const attackVCF = findVCFMove(flat, aiCode, config.vcfMaxDepth, vcfDeadline);
    if (attackVCF !== -1 && flat[attackVCF] === EMPTY) {
      return indexToPos(attackVCF);
    }

    const oppVCF = findVCFMove(
      flat,
      oppCode,
      Math.max(4, config.vcfMaxDepth - 2),
      startTime + config.vcfTimeBudgetMs + 100
    );
    if (oppVCF !== -1 && flat[oppVCF] === EMPTY) {
      // Strongly prefer defending the opponent's VCF ignition square unless search finds better
      const defenseIdx = candidates.findIndex((c) => c.idx === oppVCF);
      if (defenseIdx > 0) {
        const [item] = candidates.splice(defenseIdx, 1);
        candidates.unshift(item);
      } else if (defenseIdx === -1) {
        candidates.unshift({
          idx: oppVCF,
          combined: SCORE.DOUBLE_DEAD_FOUR,
          attack: analyzeMoveThreat(flat, oppVCF, aiCode),
          defense: analyzeMoveThreat(flat, oppVCF, oppCode),
        });
      }
    }
  }

  // 4. Medium: single fixed-depth Alpha-Beta; Hard: Iterative Deepening with TT & killer moves
  const { hi, lo } = computeZobrist(flat);
  const ctx: SearchContext = {
    flat,
    rootPlayer: aiCode,
    config,
    deadline: startTime + config.timeBudgetMs,
    timedOut: false,
    nodes: 0,
    hashHi: hi,
    hashLo: lo,
    tt: new Map<string, TTEntry>(),
    killers: Array.from({ length: 12 }, () => [-1, -1]),
  };

  let rootMoves = candidates.map((c) => c.idx);
  let bestMove = rootMoves[0];

  if (!config.useIterativeDeepening) {
    const result = searchRoot(ctx, config.maxDepth, rootMoves);
    if (result.bestMove !== -1 && flat[result.bestMove] === EMPTY) {
      bestMove = result.bestMove;
    }
  } else {
    for (let depth = 2; depth <= config.maxDepth; depth++) {
      const result = searchRoot(ctx, depth, rootMoves);
      if (result.completed && result.bestMove !== -1 && flat[result.bestMove] === EMPTY) {
        bestMove = result.bestMove;
        // Move principal variation candidate to front for next iteration
        const idx = rootMoves.indexOf(bestMove);
        if (idx > 0) {
          rootMoves = [bestMove, ...rootMoves.slice(0, idx), ...rootMoves.slice(idx + 1)];
        }
        // Early stop on forced winning line
        if (result.bestScore >= SCORE.LIVE_FOUR) {
          break;
        }
      }
      if (ctx.timedOut || Date.now() >= ctx.deadline) {
        break;
      }
    }
  }

  if (bestMove === -1 || flat[bestMove] !== EMPTY) {
    bestMove = findFirstEmpty(flat);
  }

  return bestMove !== -1 ? indexToPos(bestMove) : null;
}

export { evaluateBoard } from './aiEvaluation';
