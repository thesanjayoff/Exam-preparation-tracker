import { describe, expect, it } from 'vitest';
import { OFFICIAL_SYLLABI } from '../../data/officialExams';
import { assessTopicMemoryHealth, computeTopicNextIntervalDays } from '../revisionScheduler';
import type { TopicProgress } from '../../types/domain';

describe('Transparent topic revision scheduler & memory health', () => {
  it('shortens interval on low confidence and low accuracy, and expands on high confidence', () => {
    const low = computeTopicNextIntervalDays(1, 10, 0.4);
    const high = computeTopicNextIntervalDays(5, 10, 0.9);
    expect(low).toBeLessThan(10);
    expect(high).toBeGreaterThan(10);
  });

  it('produces transparent reasons, supports overrides, and computes revision budget', () => {
    const nodes = OFFICIAL_SYLLABI['tnpsc-group-4'].nodes;
    const now = new Date('2026-12-13T10:00:00Z');
    const progressMap: Record<string, TopicProgress> = {
      'g4-pa-u1-t1': {
        topicId: 'g4-pa-u1-t1',
        status: 'studied_once',
        confidence: 2,
        estimatedHours: 7,
        actualHours: 3,
        lastStudiedAt: '2026-11-28',
        revisionIntervalDays: 5,
        difficulty: 'hard',
        importance: 4,
        resources: [],
      },
      'g4-pa-u4-t1': {
        topicId: 'g4-pa-u4-t1',
        status: 'revised',
        confidence: 5,
        estimatedHours: 8,
        actualHours: 7,
        lastStudiedAt: '2026-12-12',
        revisionOverrideAt: '2026-12-13',
        revisionIntervalDays: 14,
        difficulty: 'easy',
        importance: 5,
        resources: [],
      },
    };

    const summary = assessTopicMemoryHealth({
      nodes,
      progressMap,
      flashcards: [],
      mocks: [],
      examDateIso: '2027-02-15',
      remainingStudyHours: 120,
      now,
    });

    expect(summary.assessments.length).toBe(2);
    const sci = summary.assessments.find((a) => a.topicId === 'g4-pa-u1-t1');
    const pol = summary.assessments.find((a) => a.topicId === 'g4-pa-u4-t1');
    expect(sci?.isDue).toBe(true);
    expect(sci?.reason.en).toContain('Studied 15d ago');
    expect(pol?.isDue).toBe(true);
    expect(pol?.isOverridden).toBe(true);
    expect(summary.fitsInBudget).toBe(true);
  });
});
