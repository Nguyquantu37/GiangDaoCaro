import type { AIDifficulty } from '../types/game';

export interface AIDifficultyConfig {
  id: AIDifficulty;
  label: string;
  description: string;
  maxDepth: number;
  timeBudgetMs: number;
  rootCandidates: number;
  innerCandidates: number;
  defenseWeight: number;
  useIterativeDeepening: boolean;
  useTranspositionTable: boolean;
  useVCF: boolean;
  vcfMaxDepth: number;
  vcfTimeBudgetMs: number;
  topRandomPool: number;
  thinkingDelayMs: number;
}

export const AI_DIFFICULTY_CONFIGS: Record<AIDifficulty, AIDifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    description: 'Relaxed play with light heuristics and occasional variation.',
    maxDepth: 1,
    timeBudgetMs: 120,
    rootCandidates: 8,
    innerCandidates: 6,
    defenseWeight: 0.45,
    useIterativeDeepening: false,
    useTranspositionTable: false,
    useVCF: false,
    vcfMaxDepth: 0,
    vcfTimeBudgetMs: 0,
    topRandomPool: 5,
    thinkingDelayMs: 260,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    description: 'Heuristic lookahead with Alpha-Beta pruning and threat blocking.',
    maxDepth: 2,
    timeBudgetMs: 450,
    rootCandidates: 12,
    innerCandidates: 9,
    defenseWeight: 1.15,
    useIterativeDeepening: false,
    useTranspositionTable: false,
    useVCF: false,
    vcfMaxDepth: 0,
    vcfTimeBudgetMs: 0,
    topRandomPool: 1,
    thinkingDelayMs: 280,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    description: 'Iterative deepening Alpha-Beta, transposition table, and VCF tactics.',
    maxDepth: 5,
    timeBudgetMs: 1200,
    rootCandidates: 15,
    innerCandidates: 11,
    defenseWeight: 1.25,
    useIterativeDeepening: true,
    useTranspositionTable: true,
    useVCF: true,
    vcfMaxDepth: 8,
    vcfTimeBudgetMs: 220,
    topRandomPool: 1,
    thinkingDelayMs: 180,
  },
};

export const DIFFICULTY_LIST: AIDifficulty[] = ['easy', 'medium', 'hard'];
