import { describe, expect, it } from 'vitest';
import { diffSyllabusVersions } from '../syllabusDiff';
import type { SyllabusVersion, TopicProgress } from '../../types/domain';

describe('Syllabus version diff & progress carryover', () => {
  const baseSource = {
    sourceUrl: 'https://tnpsc.gov.in/static_pdf/syllabus/496_Group%20IV%20Syllabus.pdf',
    sourceTitle: 'TNPSC Official',
    conductingBody: 'TNPSC',
    retrievalDate: '2026-12-13',
    verificationStatus: 'official_verified' as const,
  };

  it('detects added, removed, and moved topics and carries over progress', () => {
    const v1: SyllabusVersion = {
      id: 'v1',
      examId: 'tnpsc-group-4',
      versionLabel: '2024',
      effectiveCycle: '2024',
      userReviewedBeforeSave: true,
      source: baseSource,
      nodes: [
        { id: 'u1', parentId: null, level: 'unit', title: { en: 'Polity' }, order: 1, estimatedHours: 10 },
        { id: 't1', parentId: 'u1', level: 'topic', title: { en: 'Fundamental Rights' }, order: 1, estimatedHours: 4 },
        { id: 't2', parentId: 'u1', level: 'topic', title: { en: 'Old Removed Topic' }, order: 2, estimatedHours: 3 },
      ],
    };

    const v2: SyllabusVersion = {
      id: 'v2',
      examId: 'tnpsc-group-4',
      versionLabel: '2026',
      effectiveCycle: '2026',
      userReviewedBeforeSave: true,
      source: baseSource,
      nodes: [
        { id: 'u1', parentId: null, level: 'unit', title: { en: 'Polity' }, order: 1, estimatedHours: 10 },
        { id: 't1-new', parentId: 'u1', level: 'topic', title: { en: 'Fundamental Rights' }, order: 2, estimatedHours: 4 },
        { id: 't3', parentId: 'u1', level: 'topic', title: { en: 'New Constitutional Amendments' }, order: 1, estimatedHours: 5 },
      ],
    };

    const progress: Record<string, TopicProgress> = {
      t1: {
        topicId: 't1',
        status: 'revised',
        confidence: 4,
        estimatedHours: 4,
        actualHours: 3.5,
        revisionIntervalDays: 7,
        difficulty: 'medium',
        importance: 5,
        resources: [],
      },
    };

    const { report, migratedProgress } = diffSyllabusVersions(v1, v2, progress);
    expect(report.added.map((a) => a.node.id)).toEqual(['t3']);
    expect(report.removed.map((r) => r.node.id)).toEqual(['t2']);
    expect(report.moved.map((m) => m.node.id)).toEqual(['t1-new']);
    expect(report.carriedOverProgressCount).toBe(1);
    expect(migratedProgress['t1-new']?.status).toBe('revised');
    expect(migratedProgress['t1-new']?.actualHours).toBe(3.5);
  });
});
