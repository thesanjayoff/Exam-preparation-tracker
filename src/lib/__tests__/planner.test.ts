import { describe, expect, it } from 'vitest';
import { OFFICIAL_SYLLABI } from '../../data/officialExams';
import {
  generateStudyPlan,
  getAvailableMinutesForDate,
  replanAfterMissedDays,
} from '../planner';
import type { PlannerConfig, TopicProgress } from '../../types/domain';

describe('Constraint-based study planner & kind re-planning', () => {
  const nodes = OFFICIAL_SYLLABI['tnpsc-group-4'].nodes;
  const baseConfig: PlannerConfig = {
    examId: 'tnpsc-group-4',
    targetDate: '2027-03-15',
    weekdayHours: 3,
    weekendHours: 5,
    dailyHardCapHours: 8,
    restDayOfWeek: 0, // Sunday
    maxContinuousMinutes: 45,
    breakMinutes: 10,
    longBreakMinutes: 25,
    morningPreferredCategories: ['Tamil'],
    exceptions: [{ date: '2026-12-25', reason: 'Festival', availableHours: 0 }],
    desiredRetention: 0.9,
  };

  it('respects rest days, leave exceptions, and daily cap', () => {
    // 2026-12-13 is a Sunday
    expect(getAvailableMinutesForDate('2026-12-13', baseConfig)).toBe(0);
    // 2026-12-25 is an exception
    expect(getAvailableMinutesForDate('2026-12-25', baseConfig)).toBe(0);
    // Hard cap enforced even if weekdayHours exceeds cap
    const overConfig = { ...baseConfig, weekdayHours: 14, dailyHardCapHours: 7 };
    expect(getAvailableMinutesForDate('2026-12-14', overConfig)).toBe(7 * 60);
  });

  it('interleaves subjects and warns honestly when target date cannot fit remaining syllabus', () => {
    const emptyProgress: Record<string, TopicProgress> = {};
    const tightConfig: PlannerConfig = {
      ...baseConfig,
      targetDate: '2026-12-20', // only 7 days for ~175h syllabus!
      weekdayHours: 2,
      weekendHours: 3,
    };

    const res = generateStudyPlan({
      startDateIso: '2026-12-13',
      config: tightConfig,
      nodes,
      progressMap: emptyProgress,
    });

    expect(res.coveragePossible).toBe(false);
    expect(res.droppedTopics.length).toBeGreaterThan(0);
    expect(res.honestWarning?.en).toContain('Honest heads-up');
  });

  it('re-plans kindly after missed days with clear non-shaming summary', () => {
    const res = replanAfterMissedDays({
      todayIso: '2026-12-13',
      missedDates: ['2026-12-11', '2026-12-12'],
      config: baseConfig,
      nodes,
      progressMap: {},
    });

    expect(res.replanSummary?.en).toContain('Rebalanced gently');
    expect(res.blocks.some((b) => b.kind === 'rest')).toBe(true);
    expect(res.blocks.some((b) => b.kind === 'mock')).toBe(true);
  });
});
