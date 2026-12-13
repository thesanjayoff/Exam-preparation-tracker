import { describe, expect, it } from 'vitest';
import { OFFICIAL_SYLLABI } from '../../data/officialExams';
import { getTaggingCoverage, suggestTopicsForQuestion } from '../questionTagging';

describe('Question tagging suggestions & partial coverage tracking', () => {
  it('suggests relevant syllabus topics in Tamil and English from keywords', () => {
    const topics = OFFICIAL_SYLLABI['tnpsc-group-4'].nodes;
    const suggestions = suggestTopicsForQuestion({
      hintText: 'Article 21 Fundamental Rights',
      questionNumber: 12,
      topics,
    });
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions[0].topicId).toBe('g4-pa-u4-t1');
  });

  it('computes partial tagging coverage accurately', () => {
    const cov = getTaggingCoverage([
      { questionNumber: 1, sectionId: 's', questionType: 'MCQ', userAnswer: 'A', tentativeKeyAnswer: 'A', topicId: 't1' },
      { questionNumber: 2, sectionId: 's', questionType: 'MCQ', userAnswer: 'B', tentativeKeyAnswer: 'C' },
    ]);
    expect(cov).toEqual({ tagged: 1, total: 2, percent: 50 });
  });
});
