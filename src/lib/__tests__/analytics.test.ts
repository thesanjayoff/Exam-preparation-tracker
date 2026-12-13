import { describe, expect, it } from 'vitest';
import { createDemoDataset } from '../../data/demoData';
import { OFFICIAL_EXAMS, OFFICIAL_SYLLABI } from '../../data/officialExams';
import { buildPracticeQuiz, computeExamAnalytics } from '../analytics';

describe('Mock analytics, weak-topic detection, readiness band & practice tools', () => {
  it('ranks weak topics with evidence and never outputs fake rank predictions', () => {
    const demo = createDemoDataset();
    const exam = OFFICIAL_EXAMS.find((e) => e.id === 'tnpsc-group-4')!;
    const topics = OFFICIAL_SYLLABI['tnpsc-group-4'].nodes;

    const summary = computeExamAnalytics({
      exam,
      mocks: demo.mocks,
      topics,
      progressMap: demo.progressMap,
    });

    expect(summary.testTrends).toHaveLength(6);
    expect(summary.weakTopics.length).toBeGreaterThan(0);
    // Science topic had ~40% accuracy in demo dataset so should surface at/near top
    expect(summary.weakTopics.some((w) => w.topicId === 'g4-pa-u1-t1')).toBe(true);
    expect(summary.readinessBand.assumptions.some((a) => /Never a rank/i.test(a))).toBe(true);
  });

  it('builds redo-wrong practice sessions from actual mock errors without AI content', () => {
    const demo = createDemoDataset();
    const redo = buildPracticeQuiz({
      mode: 'redo_wrong',
      flashcards: demo.flashcards,
      mocks: demo.mocks,
    });
    expect(redo.length).toBeGreaterThan(0);
    expect(redo[0].sourceKind).toBe('wrong_mock');
  });
});
