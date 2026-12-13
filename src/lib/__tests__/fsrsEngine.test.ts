import { describe, expect, it } from 'vitest';
import { createEmptyCard, fsrs, generatorParameters, Rating } from 'ts-fsrs';
import {
  applyFsrsReview,
  computeReviewLogLoss,
  createNewFlashcard,
  forecastDueCounts,
  optimizeFsrsParameters,
  renderClozePrompt,
} from '../fsrsEngine';
import type { ReviewLogRecord } from '../../types/domain';

describe('FSRS-6 wrapper against ts-fsrs reference test vectors', () => {
  it('matches ts-fsrs output exactly across Good/Again/Hard/Easy rating sequences', () => {
    const start = new Date('2026-01-01T09:00:00Z');
    const refScheduler = fsrs(
      generatorParameters({ request_retention: 0.9, enable_fuzz: false, enable_short_term: true })
    );
    let refCard = createEmptyCard(start);
    let fc = createNewFlashcard({
      id: 'vec-1',
      examId: 'tnpsc-group-4',
      topicId: 'g4-pa-u4-t1',
      front: 'Article 21',
      back: 'Right to Life',
      now: start,
    });

    const ratings: Array<1 | 2 | 3 | 4> = [3, 3, 2, 4, 1, 3];
    let current = new Date(start);

    for (const r of ratings) {
      const refNext = refScheduler.next(refCard, current, r as Rating.Again);
      const res = applyFsrsReview(fc, r, current, 0.9);
      expect(res.updatedCard.stability).toBeCloseTo(refNext.card.stability, 6);
      expect(res.updatedCard.difficulty).toBeCloseTo(refNext.card.difficulty, 6);
      expect(res.updatedCard.scheduled_days).toBe(refNext.card.scheduled_days);
      expect(res.updatedCard.due).toBe(refNext.card.due.toISOString());

      refCard = refNext.card;
      fc = res.updatedCard;
      current = new Date(refNext.card.due.getTime() + 3600000);
    }
  });

  it('renders cloze prompts safely and computes 7-day forecast', () => {
    const cloze = 'Article {{c1::32::heart and soul}} guarantees constitutional remedies.';
    expect(renderClozePrompt(cloze, false)).toBe(
      'Article [... heart and soul ...] guarantees constitutional remedies.'
    );
    expect(renderClozePrompt(cloze, true)).toBe(
      'Article [32] guarantees constitutional remedies.'
    );

    const now = new Date('2026-06-01T08:00:00Z');
    const c1 = createNewFlashcard({
      id: 'f1',
      examId: 'e',
      topicId: 't',
      front: 'q',
      back: 'a',
      now,
    });
    const forecast = forecastDueCounts([c1], 7, now);
    expect(forecast[0]).toBe(1);
  });

  it('requires >= 100 reviews to optimize and reduces log-loss when sufficient history exists', () => {
    const smallLogs: ReviewLogRecord[] = Array.from({ length: 20 }, (_, i) => ({
      id: `l-${i}`,
      cardId: 'c1',
      topicId: 't1',
      rating: 3,
      state: 2,
      due: '2026-01-10T00:00:00Z',
      stability: 5,
      difficulty: 4,
      elapsed_days: 4,
      scheduled_days: 5,
      reviewedAt: '2026-01-05T00:00:00Z',
    }));
    const skipped = optimizeFsrsParameters(smallLogs);
    expect(skipped.optimized).toBe(false);

    // Build 120 realistic logs where true memory stability is slightly higher than initial estimate
    const richLogs: ReviewLogRecord[] = Array.from({ length: 120 }, (_, i) => ({
      id: `rl-${i}`,
      cardId: `c-${i % 10}`,
      topicId: 't1',
      rating: i % 8 === 0 ? 1 : 3,
      state: 2,
      due: '2026-01-10T00:00:00Z',
      stability: 4,
      difficulty: 5,
      elapsed_days: 5,
      scheduled_days: 5,
      reviewedAt: '2026-01-05T00:00:00Z',
    }));
    const opt = optimizeFsrsParameters(richLogs);
    expect(opt.optimized).toBe(true);
    expect(opt.optimizedLogLoss).toBeLessThanOrEqual(computeReviewLogLoss(richLogs));
  });
});
