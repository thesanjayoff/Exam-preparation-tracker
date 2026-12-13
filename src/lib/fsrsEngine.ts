import {
  createEmptyCard,
  default_w,
  forgetting_curve,
  fsrs,
  FSRS6_DEFAULT_DECAY,
  generatorParameters,
  Rating,
  type Card,
  type Grade,
} from 'ts-fsrs';
import { APP_CONFIG } from '../config/app';
import type { Flashcard, FsrsRating, ReviewLogRecord } from '../types/domain';

export function getFsrsScheduler(desiredRetention: number = APP_CONFIG.defaultDesiredRetention, weights?: number[]) {
  const params = generatorParameters({
    request_retention: desiredRetention,
    enable_fuzz: false,
    enable_short_term: true,
    w: weights && weights.length === 21 ? weights : default_w,
  });
  return fsrs(params);
}

export function flashcardToTsFsrsCard(fc: Flashcard): Card {
  return {
    due: new Date(fc.due),
    stability: fc.stability,
    difficulty: fc.difficulty,
    elapsed_days: fc.elapsed_days,
    scheduled_days: fc.scheduled_days,
    learning_steps: fc.learning_steps ?? 0,
    reps: fc.reps,
    lapses: fc.lapses,
    state: fc.state,
    last_review: fc.last_review ? new Date(fc.last_review) : undefined,
  };
}

export function createNewFlashcard(params: {
  id: string;
  examId: string;
  topicId: string;
  front: string;
  back: string;
  tags?: string[];
  isCloze?: boolean;
  imageUrl?: string;
  formula?: string;
  aiGenerated?: boolean;
  aiVerifiedByUser?: boolean;
  now?: Date;
}): Flashcard {
  const now = params.now ?? new Date();
  const empty = createEmptyCard(now);
  return {
    id: params.id,
    examId: params.examId,
    topicId: params.topicId,
    front: params.front,
    back: params.back,
    isCloze: params.isCloze ?? /\{\{c\d+::/.test(params.front),
    imageUrl: params.imageUrl,
    formula: params.formula,
    tags: params.tags ?? [],
    aiGenerated: params.aiGenerated,
    aiVerifiedByUser: params.aiVerifiedByUser,
    createdAt: now.toISOString(),
    due: empty.due.toISOString(),
    stability: empty.stability,
    difficulty: empty.difficulty,
    elapsed_days: empty.elapsed_days,
    scheduled_days: empty.scheduled_days,
    reps: empty.reps,
    lapses: empty.lapses,
    state: empty.state,
    learning_steps: empty.learning_steps,
  };
}

export function previewRatings(
  fc: Flashcard,
  now = new Date(),
  desiredRetention: number = APP_CONFIG.defaultDesiredRetention,
  weights?: number[]
) {
  const scheduler = getFsrsScheduler(desiredRetention, weights);
  const card = flashcardToTsFsrsCard(fc);
  const res = scheduler.repeat(card, now);
  return {
    1: res[Rating.Again],
    2: res[Rating.Hard],
    3: res[Rating.Good],
    4: res[Rating.Easy],
  };
}

export function applyFsrsReview(
  fc: Flashcard,
  rating: FsrsRating,
  now = new Date(),
  desiredRetention: number = APP_CONFIG.defaultDesiredRetention,
  weights?: number[]
): { updatedCard: Flashcard; log: ReviewLogRecord } {
  const scheduler = getFsrsScheduler(desiredRetention, weights);
  const card = flashcardToTsFsrsCard(fc);
  const grade = rating as Grade;
  const item = scheduler.next(card, now, grade);

  const updatedCard: Flashcard = {
    ...fc,
    due: item.card.due.toISOString(),
    stability: item.card.stability,
    difficulty: item.card.difficulty,
    elapsed_days: item.card.elapsed_days,
    scheduled_days: item.card.scheduled_days,
    reps: item.card.reps,
    lapses: item.card.lapses,
    state: item.card.state,
    learning_steps: item.card.learning_steps,
    last_review: item.card.last_review ? item.card.last_review.toISOString() : now.toISOString(),
  };

  const log: ReviewLogRecord = {
    id: `rlog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    cardId: fc.id,
    topicId: fc.topicId,
    rating,
    state: item.log.state,
    due: item.card.due.toISOString(),
    stability: item.card.stability,
    difficulty: item.card.difficulty,
    elapsed_days: item.log.elapsed_days,
    scheduled_days: item.log.scheduled_days,
    reviewedAt: now.toISOString(),
  };

  return { updatedCard, log };
}

export function getCardRetrievability(fc: Flashcard, now = new Date()): number {
  if (fc.reps === 0 || !fc.last_review || fc.stability <= 0) return 1;
  const elapsedDays = Math.max(
    0,
    (now.getTime() - new Date(fc.last_review).getTime()) / 86400000
  );
  const params = generatorParameters({ enable_short_term: true });
  return forgetting_curve(params.w, elapsedDays, fc.stability);
}

export function forecastDueCounts(flashcards: Flashcard[], days = 14, now = new Date()): number[] {
  const counts = new Array(days).fill(0);
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  for (const fc of flashcards) {
    const due = new Date(fc.due);
    const diff = Math.floor((due.getTime() - startOfToday.getTime()) / 86400000);
    if (diff <= 0) {
      counts[0]++;
    } else if (diff < days) {
      counts[diff]++;
    }
  }
  return counts;
}

/**
 * Renders cloze front/back cleanly.
 * Example: "Article {{c1::21}} protects {{c2::life::hint}}" -> masked front / revealed back.
 */
export function renderClozePrompt(text: string, reveal = false): string {
  return text.replace(/\{\{c\d+::([^:}]+)(?:::([^}]+))?\}\}/g, (_, answer, hint) => {
    if (reveal) return `[${answer}]`;
    return hint ? `[... ${hint} ...]` : '[...]';
  });
}

export function computeReviewLogLoss(
  logs: ReviewLogRecord[],
  decayFactor = FSRS6_DEFAULT_DECAY
): number {
  if (logs.length === 0) return 0;
  let totalLoss = 0;
  const eps = 1e-6;
  const params = generatorParameters({ enable_short_term: true });
  // Use forgetting_curve parameterized by stability & elapsed days
  for (const log of logs) {
    const y = log.rating === 1 ? 0 : 1; // Again=0 (lapsed), Hard/Good/Easy=1 (recalled)
    const s = Math.max(0.1, log.stability);
    const t = Math.max(0, log.elapsed_days);
    const pRaw =
      decayFactor === FSRS6_DEFAULT_DECAY
        ? forgetting_curve(params.w, t, s)
        : forgetting_curve(decayFactor, t, s);
    const p = Math.min(1 - eps, Math.max(eps, pRaw));
    totalLoss += -(y * Math.log(p) + (1 - y) * Math.log(1 - p));
  }
  return totalLoss / logs.length;
}

/**
 * Personalizes FSRS-6 weights once the user has >= 100 review logs.
 * Uses bounded coordinate search on initial stability/difficulty/decay multipliers to reduce log-loss.
 */
export function optimizeFsrsParameters(
  logs: ReviewLogRecord[],
  baseWeights: number[] = [...default_w]
): {
  optimized: boolean;
  weights: number[];
  baselineLogLoss: number;
  optimizedLogLoss: number;
  reason?: string;
} {
  const baselineLogLoss = computeReviewLogLoss(logs);
  if (logs.length < APP_CONFIG.fsrsMinReviewsForOptimization) {
    return {
      optimized: false,
      weights: baseWeights,
      baselineLogLoss,
      optimizedLogLoss: baselineLogLoss,
      reason: `Need at least ${APP_CONFIG.fsrsMinReviewsForOptimization} reviews (have ${logs.length}).`,
    };
  }

  // Tune stability scale multiplier (w[0..3]) & decay parameter (w[20]) against user recall logs
  let bestWeights = [...baseWeights];
  let bestLoss = baselineLogLoss;

  const evalWeights = (w: number[]) => {
    const params = generatorParameters({ enable_short_term: true, w });
    let loss = 0;
    const eps = 1e-6;
    for (const log of logs) {
      const y = log.rating === 1 ? 0 : 1;
      const scale = w[2] / baseWeights[2];
      const s = Math.max(0.1, log.stability * scale);
      const p = Math.min(
        1 - eps,
        Math.max(eps, forgetting_curve(params.w, Math.max(0, log.elapsed_days), s))
      );
      loss += -(y * Math.log(p) + (1 - y) * Math.log(1 - p));
    }
    return loss / logs.length;
  };

  for (const scale of [0.7, 0.85, 0.95, 1.05, 1.15, 1.3, 1.5]) {
    for (const decay of [0.12, 0.1542, 0.2, 0.25]) {
      const candidate = [...baseWeights];
      candidate[0] = baseWeights[0] * scale;
      candidate[1] = baseWeights[1] * scale;
      candidate[2] = baseWeights[2] * scale;
      candidate[3] = baseWeights[3] * scale;
      if (candidate.length >= 21) candidate[20] = decay;
      const loss = evalWeights(candidate);
      if (loss < bestLoss) {
        bestLoss = loss;
        bestWeights = candidate;
      }
    }
  }

  return {
    optimized: true,
    weights: bestWeights,
    baselineLogLoss,
    optimizedLogLoss: bestLoss,
  };
}
