import { BOARD_SIZE, WIN_LENGTH, type Board, type Player } from '../types/game';
import { DIRECTIONS } from './winDetection';

export const EMPTY = 0;
export const PLAYER_X = 1;
export const PLAYER_O = 2;

export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE;

export const SCORE = {
  FIVE: 100_000_000,
  LIVE_FOUR: 10_000_000,
  DOUBLE_DEAD_FOUR: 5_000_000,
  FOUR_THREE: 2_200_000,
  DOUBLE_THREE: 650_000,
  DEAD_FOUR: 160_000,
  LIVE_THREE: 28_000,
  SLEEP_THREE: 2_000,
  LIVE_TWO: 1_000,
  SLEEP_TWO: 160,
  LIVE_ONE: 30,
  SLEEP_ONE: 6,
} as const;

export interface MoveThreat {
  score: number;
  isWin: boolean;
  liveFours: number;
  deadFours: number;
  liveThrees: number;
  sleepThrees: number;
  liveTwos: number;
  sleepTwos: number;
}

export interface LineCounts {
  fives: number;
  liveFours: number;
  deadFours: number;
  liveThrees: number;
  sleepThrees: number;
  liveTwos: number;
  sleepTwos: number;
}

export function playerToCode(player: Player): number {
  return player === 'X' ? PLAYER_X : PLAYER_O;
}

export function opponentCode(code: number): number {
  return code === PLAYER_X ? PLAYER_O : PLAYER_X;
}

export function toFlatBoard(board: Board): Uint8Array {
  const flat = new Uint8Array(CELL_COUNT);
  for (let r = 0; r < BOARD_SIZE; r++) {
    const row = board[r];
    if (!row) continue;
    const offset = r * BOARD_SIZE;
    for (let c = 0; c < BOARD_SIZE; c++) {
      const cell = row[c];
      if (cell === 'X') {
        flat[offset + c] = PLAYER_X;
      } else if (cell === 'O') {
        flat[offset + c] = PLAYER_O;
      }
    }
  }
  return flat;
}

export function indexToPos(idx: number): { row: number; col: number } {
  return {
    row: Math.floor(idx / BOARD_SIZE),
    col: idx % BOARD_SIZE,
  };
}

export function posToIndex(row: number, col: number): number {
  return row * BOARD_SIZE + col;
}

export function centerBias(idx: number): number {
  const row = Math.floor(idx / BOARD_SIZE);
  const col = idx % BOARD_SIZE;
  const center = Math.floor(BOARD_SIZE / 2);
  const chebyshev = Math.max(Math.abs(row - center), Math.abs(col - center));
  const manhattan = Math.abs(row - center) + Math.abs(col - center);
  return (center - chebyshev) * 6 + (BOARD_SIZE - manhattan) * 2;
}

export function isWinAtFlat(flat: Uint8Array, idx: number, player: number): boolean {
  const row = Math.floor(idx / BOARD_SIZE);
  const col = idx % BOARD_SIZE;

  for (let d = 0; d < 4; d++) {
    const dr = DIRECTIONS[d][0];
    const dc = DIRECTIONS[d][1];
    let count = 1;

    let r = row - dr;
    let c = col - dc;
    while (
      r >= 0 &&
      r < BOARD_SIZE &&
      c >= 0 &&
      c < BOARD_SIZE &&
      flat[r * BOARD_SIZE + c] === player
    ) {
      count++;
      r -= dr;
      c -= dc;
    }

    r = row + dr;
    c = col + dc;
    while (
      r >= 0 &&
      r < BOARD_SIZE &&
      c >= 0 &&
      c < BOARD_SIZE &&
      flat[r * BOARD_SIZE + c] === player
    ) {
      count++;
      r += dr;
      c += dc;
    }

    if (count >= WIN_LENGTH) {
      return true;
    }
  }

  return false;
}

// Reusable 11-cell strip buffer for fast zero-allocation threat checks:
// value 0 = empty, 1 = player, 2 = opponent or out-of-bounds
const stripBuf = new Uint8Array(11);
const STRIP_CENTER = 5;

function stripHasFiveAt(pos: number): boolean {
  let count = 1;
  for (let i = pos - 1; i >= 0 && stripBuf[i] === 1; i--) {
    count++;
  }
  for (let i = pos + 1; i < 11 && stripBuf[i] === 1; i++) {
    count++;
  }
  return count >= WIN_LENGTH;
}

function countImmediateWinsInStrip(): number {
  let wins = 0;
  for (let i = 1; i <= 9; i++) {
    if (stripBuf[i] === 0) {
      stripBuf[i] = 1;
      if (stripHasFiveAt(i)) {
        wins++;
      }
      stripBuf[i] = 0;
      if (wins >= 2) {
        return wins;
      }
    }
  }
  return wins;
}

/**
 * Classifies the tactical threat produced by placing `player` at empty cell `idx`.
 * Uses an 11-cell strip per axis to catch contiguous AND gapped fours/threes accurately.
 */
export function analyzeMoveThreat(
  flat: Uint8Array,
  idx: number,
  player: number
): MoveThreat {
  const row = Math.floor(idx / BOARD_SIZE);
  const col = idx % BOARD_SIZE;

  let liveFours = 0;
  let deadFours = 0;
  let liveThrees = 0;
  let sleepThrees = 0;
  let liveTwos = 0;
  let sleepTwos = 0;
  let baseScore = 0;

  for (let d = 0; d < 4; d++) {
    const dr = DIRECTIONS[d][0];
    const dc = DIRECTIONS[d][1];

    // Fill 11-cell strip centered at idx (offset -5..+5)
    for (let k = -5; k <= 5; k++) {
      const r = row + dr * k;
      const c = col + dc * k;
      const sIdx = k + STRIP_CENTER;
      if (k === 0) {
        stripBuf[sIdx] = 1;
      } else if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) {
        stripBuf[sIdx] = 2;
      } else {
        const val = flat[r * BOARD_SIZE + c];
        stripBuf[sIdx] = val === EMPTY ? 0 : val === player ? 1 : 2;
      }
    }

    // 1. Immediate five (win)
    if (stripHasFiveAt(STRIP_CENTER)) {
      return {
        score: SCORE.FIVE,
        isWin: true,
        liveFours: 0,
        deadFours: 0,
        liveThrees: 0,
        sleepThrees: 0,
        liveTwos: 0,
        sleepTwos: 0,
      };
    }

    // 2. Check live four (>= 2 immediate win completions) vs dead four (1 completion)
    const winCompletions = countImmediateWinsInStrip();
    if (winCompletions >= 2) {
      liveFours++;
      baseScore += SCORE.LIVE_FOUR;
      continue;
    }
    if (winCompletions === 1) {
      deadFours++;
      baseScore += SCORE.DEAD_FOUR;
      continue;
    }

    // 3. Check if one more stone creates a live four (=> live three) or dead four (=> sleep three)
    let createsLiveFour = false;
    let createsDeadFour = false;
    for (let e = 2; e <= 8; e++) {
      if (stripBuf[e] === 0) {
        stripBuf[e] = 1;
        const nextWins = countImmediateWinsInStrip();
        stripBuf[e] = 0;
        if (nextWins >= 2) {
          createsLiveFour = true;
          break;
        }
        if (nextWins === 1) {
          createsDeadFour = true;
        }
      }
    }

    if (createsLiveFour) {
      liveThrees++;
      baseScore += SCORE.LIVE_THREE;
      continue;
    }
    if (createsDeadFour) {
      sleepThrees++;
      baseScore += SCORE.SLEEP_THREE;
      continue;
    }

    // 4. Evaluate 5-cell windows containing STRIP_CENTER for twos and ones
    let windowsOf2 = 0;
    let windowsOf1 = 0;
    for (let start = 1; start <= 5; start++) {
      let own = 0;
      let blocked = false;
      for (let j = 0; j < 5; j++) {
        const v = stripBuf[start + j];
        if (v === 2) {
          blocked = true;
          break;
        }
        if (v === 1) {
          own++;
        }
      }
      if (!blocked) {
        if (own === 2) windowsOf2++;
        else if (own === 1) windowsOf1++;
      }
    }

    if (windowsOf2 >= 2) {
      liveTwos++;
      baseScore += SCORE.LIVE_TWO;
    } else if (windowsOf2 === 1) {
      sleepTwos++;
      baseScore += SCORE.SLEEP_TWO;
    } else if (windowsOf1 >= 2) {
      baseScore += SCORE.LIVE_ONE;
    } else if (windowsOf1 === 1) {
      baseScore += SCORE.SLEEP_ONE;
    }
  }

  // Compound fork bonuses
  if (deadFours >= 2) {
    baseScore += SCORE.DOUBLE_DEAD_FOUR;
  } else if (deadFours >= 1 && liveThrees >= 1) {
    baseScore += SCORE.FOUR_THREE;
  } else if (liveThrees >= 2) {
    baseScore += SCORE.DOUBLE_THREE;
  }

  return {
    score: baseScore + centerBias(idx),
    isWin: false,
    liveFours,
    deadFours,
    liveThrees,
    sleepThrees,
    liveTwos,
    sleepTwos,
  };
}

// Precompute all 72 lines of length >= 5 on the 15x15 board once
const ALL_LINES: number[][] = (() => {
  const lines: number[][] = [];

  // Horizontal
  for (let r = 0; r < BOARD_SIZE; r++) {
    const line: number[] = [];
    for (let c = 0; c < BOARD_SIZE; c++) line.push(r * BOARD_SIZE + c);
    lines.push(line);
  }

  // Vertical
  for (let c = 0; c < BOARD_SIZE; c++) {
    const line: number[] = [];
    for (let r = 0; r < BOARD_SIZE; r++) line.push(r * BOARD_SIZE + c);
    lines.push(line);
  }

  // Diagonal down-right
  for (let startC = 0; startC <= BOARD_SIZE - WIN_LENGTH; startC++) {
    const line: number[] = [];
    for (let k = 0; startC + k < BOARD_SIZE; k++) line.push(k * BOARD_SIZE + (startC + k));
    lines.push(line);
  }
  for (let startR = 1; startR <= BOARD_SIZE - WIN_LENGTH; startR++) {
    const line: number[] = [];
    for (let k = 0; startR + k < BOARD_SIZE; k++) line.push((startR + k) * BOARD_SIZE + k);
    lines.push(line);
  }

  // Diagonal down-left
  for (let startC = WIN_LENGTH - 1; startC < BOARD_SIZE; startC++) {
    const line: number[] = [];
    for (let k = 0; startC - k >= 0; k++) line.push(k * BOARD_SIZE + (startC - k));
    lines.push(line);
  }
  for (let startR = 1; startR <= BOARD_SIZE - WIN_LENGTH; startR++) {
    const line: number[] = [];
    for (let k = 0; startR + k < BOARD_SIZE; k++) {
      line.push((startR + k) * BOARD_SIZE + (BOARD_SIZE - 1 - k));
    }
    lines.push(line);
  }

  return lines;
})();

const lineValues = new Uint8Array(BOARD_SIZE);
const lineWinMask = new Uint8Array(BOARD_SIZE);
const lineCovered = new Uint8Array(BOARD_SIZE);

function evaluateLineForPlayer(
  flat: Uint8Array,
  line: number[],
  player: number,
  counts: LineCounts
): void {
  const len = line.length;
  let ownTotal = 0;

  for (let i = 0; i < len; i++) {
    const v = flat[line[i]];
    lineValues[i] = v;
    lineWinMask[i] = 0;
    lineCovered[i] = 0;
    if (v === player) ownTotal++;
  }

  // Fast skip lines with fewer than 2 stones of this player
  if (ownTotal < 2) {
    return;
  }

  // Check for existing 5-in-a-row
  let run = 0;
  for (let i = 0; i < len; i++) {
    if (lineValues[i] === player) {
      run++;
      if (run >= WIN_LENGTH) {
        counts.fives++;
        return;
      }
    } else {
      run = 0;
    }
  }

  // Identify winning empty squares (where placing `player` completes 5)
  for (let start = 0; start <= len - WIN_LENGTH; start++) {
    let own = 0;
    let emptyPos = -1;
    let blocked = false;
    for (let j = 0; j < WIN_LENGTH; j++) {
      const v = lineValues[start + j];
      if (v === player) {
        own++;
      } else if (v === EMPTY) {
        emptyPos = start + j;
      } else {
        blocked = true;
        break;
      }
    }
    if (!blocked && own === 4 && emptyPos >= 0) {
      lineWinMask[emptyPos] = 1;
    }
  }

  // Detect live fours: _XXXX_
  for (let i = 1; i <= len - 5; i++) {
    if (
      lineValues[i - 1] === EMPTY &&
      lineValues[i] === player &&
      lineValues[i + 1] === player &&
      lineValues[i + 2] === player &&
      lineValues[i + 3] === player &&
      lineValues[i + 4] === EMPTY
    ) {
      counts.liveFours++;
      lineWinMask[i - 1] = 2;
      lineWinMask[i + 4] = 2;
      for (let k = i; k < i + 4; k++) lineCovered[k] = 1;
    }
  }

  // Remaining winning squares correspond to dead fours (including gapped fours)
  for (let i = 0; i < len; i++) {
    if (lineWinMask[i] === 1) {
      counts.deadFours++;
      // Mark adjacent own stones so we don't double-count the same cluster as threes
      for (let k = Math.max(0, i - 4); k <= Math.min(len - 1, i + 4); k++) {
        if (lineValues[k] === player) lineCovered[k] = 1;
      }
    }
  }

  // Live threes: _XXX_ (with one extra empty on either end), _X_XX_, _XX_X_
  for (let i = 1; i <= len - 4; i++) {
    // Contiguous _XXX_
    if (
      lineValues[i - 1] === EMPTY &&
      lineValues[i] === player &&
      lineValues[i + 1] === player &&
      lineValues[i + 2] === player &&
      lineValues[i + 3] === EMPTY &&
      !lineCovered[i] &&
      !lineCovered[i + 1] &&
      !lineCovered[i + 2]
    ) {
      const leftOpen = i - 2 >= 0 && lineValues[i - 2] === EMPTY;
      const rightOpen = i + 4 < len && lineValues[i + 4] === EMPTY;
      if (leftOpen || rightOpen) {
        counts.liveThrees++;
      } else {
        counts.sleepThrees++;
      }
      lineCovered[i] = 1;
      lineCovered[i + 1] = 1;
      lineCovered[i + 2] = 1;
    }
  }

  // Broken live threes: _X_XX_ and _XX_X_
  for (let i = 1; i <= len - 5; i++) {
    if (lineValues[i - 1] !== EMPTY || lineValues[i + 4] !== EMPTY) continue;
    const p0 = lineValues[i];
    const p1 = lineValues[i + 1];
    const p2 = lineValues[i + 2];
    const p3 = lineValues[i + 3];

    const isSplitA = p0 === player && p1 === EMPTY && p2 === player && p3 === player;
    const isSplitB = p0 === player && p1 === player && p2 === EMPTY && p3 === player;
    if ((isSplitA || isSplitB) && !lineCovered[i] && !lineCovered[i + 3]) {
      counts.liveThrees++;
      lineCovered[i] = 1;
      lineCovered[i + 1] = 1;
      lineCovered[i + 2] = 1;
      lineCovered[i + 3] = 1;
    }
  }

  // Sleep threes & live/sleep twos via 5-cell unblocked windows
  for (let start = 0; start <= len - WIN_LENGTH; start++) {
    let own = 0;
    let blocked = false;
    let alreadyCounted = false;
    for (let j = 0; j < WIN_LENGTH; j++) {
      const idx = start + j;
      const v = lineValues[idx];
      if (v === player) {
        own++;
        if (lineCovered[idx]) alreadyCounted = true;
      } else if (v !== EMPTY) {
        blocked = true;
        break;
      }
    }

    if (blocked || alreadyCounted) continue;

    if (own === 3) {
      counts.sleepThrees++;
      for (let j = 0; j < WIN_LENGTH; j++) {
        if (lineValues[start + j] === player) lineCovered[start + j] = 1;
      }
    } else if (own === 2) {
      // Distinguish open two vs sleep two by checking both outer edges
      const leftOpen = start > 0 && lineValues[start - 1] === EMPTY;
      const rightOpen =
        start + WIN_LENGTH < len && lineValues[start + WIN_LENGTH] === EMPTY;
      if (leftOpen || rightOpen) {
        counts.liveTwos++;
      } else {
        counts.sleepTwos++;
      }
      for (let j = 0; j < WIN_LENGTH; j++) {
        if (lineValues[start + j] === player) lineCovered[start + j] = 1;
      }
    }
  }
}

function countsToScore(c: LineCounts): number {
  let score =
    c.liveFours * SCORE.LIVE_FOUR +
    c.deadFours * SCORE.DEAD_FOUR +
    c.liveThrees * SCORE.LIVE_THREE +
    c.sleepThrees * SCORE.SLEEP_THREE +
    c.liveTwos * SCORE.LIVE_TWO +
    c.sleepTwos * SCORE.SLEEP_TWO;

  if (c.deadFours >= 2) {
    score += SCORE.DOUBLE_DEAD_FOUR;
  } else if (c.deadFours >= 1 && c.liveThrees >= 1) {
    score += SCORE.FOUR_THREE;
  } else if (c.liveThrees >= 2) {
    score += SCORE.DOUBLE_THREE;
  }

  return score;
}

/**
 * Evaluates a flat 15x15 board from `perspective`'s point of view.
 * `sideToMove` adds crucial tempo awareness: active fours win immediately.
 */
export function evaluateFlatBoard(
  flat: Uint8Array,
  perspective: number,
  sideToMove: number = perspective
): number {
  const opp = opponentCode(perspective);

  const meCounts: LineCounts = {
    fives: 0,
    liveFours: 0,
    deadFours: 0,
    liveThrees: 0,
    sleepThrees: 0,
    liveTwos: 0,
    sleepTwos: 0,
  };
  const oppCounts: LineCounts = {
    fives: 0,
    liveFours: 0,
    deadFours: 0,
    liveThrees: 0,
    sleepThrees: 0,
    liveTwos: 0,
    sleepTwos: 0,
  };

  for (let i = 0; i < ALL_LINES.length; i++) {
    const line = ALL_LINES[i];
    evaluateLineForPlayer(flat, line, perspective, meCounts);
    if (meCounts.fives > 0) return SCORE.FIVE;
    evaluateLineForPlayer(flat, line, opp, oppCounts);
    if (oppCounts.fives > 0) return -SCORE.FIVE;
  }

  // Tempo-aware forcing threats
  if (sideToMove === perspective) {
    if (meCounts.liveFours > 0 || meCounts.deadFours > 0) {
      return SCORE.LIVE_FOUR * 2 + countsToScore(meCounts) - countsToScore(oppCounts);
    }
    if (oppCounts.liveFours > 0 || oppCounts.deadFours >= 2) {
      return -SCORE.LIVE_FOUR * 1.6 + countsToScore(meCounts) - countsToScore(oppCounts);
    }
    if (meCounts.liveThrees > 0 && oppCounts.deadFours === 0 && oppCounts.liveFours === 0) {
      return countsToScore(meCounts) * 1.15 - countsToScore(oppCounts) * 1.05;
    }
  } else {
    if (oppCounts.liveFours > 0 || oppCounts.deadFours > 0) {
      return -SCORE.LIVE_FOUR * 2 + countsToScore(meCounts) - countsToScore(oppCounts);
    }
    if (meCounts.liveFours > 0 || meCounts.deadFours >= 2) {
      return SCORE.LIVE_FOUR * 1.6 + countsToScore(meCounts) - countsToScore(oppCounts);
    }
    if (oppCounts.liveThrees > 0 && meCounts.deadFours === 0 && meCounts.liveFours === 0) {
      return countsToScore(meCounts) * 1.05 - countsToScore(oppCounts) * 1.15;
    }
  }

  const meScore = countsToScore(meCounts);
  const oppScore = countsToScore(oppCounts);

  // Subtle positional control toward the center
  let positional = 0;
  for (let i = 0; i < CELL_COUNT; i++) {
    const v = flat[i];
    if (v === perspective) {
      positional += centerBias(i);
    } else if (v === opp) {
      positional -= centerBias(i);
    }
  }

  return meScore - oppScore * 1.1 + positional;
}

/**
 * Public board evaluation helper taking the standard 2D Board.
 */
export function evaluateBoard(
  board: Board,
  perspective: Player,
  sideToMove: Player = perspective
): number {
  const flat = toFlatBoard(board);
  return evaluateFlatBoard(flat, playerToCode(perspective), playerToCode(sideToMove));
}

export function countStones(flat: Uint8Array): number {
  let count = 0;
  for (let i = 0; i < CELL_COUNT; i++) {
    if (flat[i] !== EMPTY) count++;
  }
  return count;
}

export interface ScoredCandidate {
  idx: number;
  combined: number;
  attack: MoveThreat;
  defense: MoveThreat;
}

export function findImmediateWinningMove(flat: Uint8Array, player: number): number {
  for (let idx = 0; idx < CELL_COUNT; idx++) {
    if (flat[idx] !== EMPTY) continue;
    flat[idx] = player;
    const win = isWinAtFlat(flat, idx, player);
    flat[idx] = EMPTY;
    if (win) return idx;
  }
  return -1;
}

/**
 * Generates empty candidate indices within `radius` of any existing stone,
 * ranked by combined offensive and defensive threat score.
 */
export function getCandidateMoves(
  flat: Uint8Array,
  player: number,
  maxCandidates: number,
  defenseWeight: number,
  radius: number = 2
): ScoredCandidate[] {
  const opp = opponentCode(player);
  const seen = new Uint8Array(CELL_COUNT);
  const indices: number[] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (flat[r * BOARD_SIZE + c] === EMPTY) continue;
      const rMin = Math.max(0, r - radius);
      const rMax = Math.min(BOARD_SIZE - 1, r + radius);
      const cMin = Math.max(0, c - radius);
      const cMax = Math.min(BOARD_SIZE - 1, c + radius);

      for (let nr = rMin; nr <= rMax; nr++) {
        const offset = nr * BOARD_SIZE;
        for (let nc = cMin; nc <= cMax; nc++) {
          const nIdx = offset + nc;
          if (!seen[nIdx] && flat[nIdx] === EMPTY) {
            seen[nIdx] = 1;
            indices.push(nIdx);
          }
        }
      }
    }
  }

  // Fallback if board is empty or unexpectedly disconnected
  if (indices.length === 0) {
    const centerIdx = Math.floor(BOARD_SIZE / 2) * BOARD_SIZE + Math.floor(BOARD_SIZE / 2);
    if (flat[centerIdx] === EMPTY) {
      const attack = analyzeMoveThreat(flat, centerIdx, player);
      const defense = analyzeMoveThreat(flat, centerIdx, opp);
      return [{ idx: centerIdx, combined: attack.score, attack, defense }];
    }
    for (let i = 0; i < CELL_COUNT; i++) {
      if (flat[i] === EMPTY) {
        const attack = analyzeMoveThreat(flat, i, player);
        const defense = analyzeMoveThreat(flat, i, opp);
        return [{ idx: i, combined: attack.score, attack, defense }];
      }
    }
    return [];
  }

  const scored: ScoredCandidate[] = indices.map((idx) => {
    const attack = analyzeMoveThreat(flat, idx, player);
    const defense = analyzeMoveThreat(flat, idx, opp);
    return {
      idx,
      combined: attack.score + defense.score * defenseWeight + centerBias(idx),
      attack,
      defense,
    };
  });

  scored.sort((a, b) => b.combined - a.combined);

  // Never prune away immediate wins, live-fours, or critical blocks
  if (scored.length <= maxCandidates) {
    return scored;
  }

  const selected = scored.slice(0, maxCandidates);
  const selectedSet = new Set(selected.map((s) => s.idx));
  for (let i = maxCandidates; i < scored.length; i++) {
    const c = scored[i];
    if (
      c.attack.isWin ||
      c.defense.isWin ||
      c.attack.liveFours > 0 ||
      c.defense.liveFours > 0
    ) {
      if (!selectedSet.has(c.idx)) {
        selected.push(c);
        selectedSet.add(c.idx);
      }
    }
  }

  return selected;
}
