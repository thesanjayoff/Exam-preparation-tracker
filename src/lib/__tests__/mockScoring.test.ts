import { describe, expect, it } from 'vitest';
import { OFFICIAL_EXAMS } from '../../data/officialExams';
import {
  applyFinalAnswerKey,
  parseFastResponsesPaste,
  scoreMockTest,
} from '../mockScoring';
import type { MockTest } from '../../types/domain';

describe('Mock test scoring across official marking schemes', () => {
  const g4 = OFFICIAL_EXAMS.find((e) => e.id === 'tnpsc-group-4')!;
  const gateCs = OFFICIAL_EXAMS.find((e) => e.id === 'gate-cs')!;
  const upsc = OFFICIAL_EXAMS.find((e) => e.id === 'upsc-cse')!;

  it('scores TNPSC Group 4 with 1.5 marks, zero negative, and 40% Tamil qualifying threshold', () => {
    const schemes = {
      'g4-part-a-gs': g4.stages[0].papers[0].markingScheme,
      'g4-part-c-tamil': g4.stages[0].papers[2].markingScheme,
    };
    const mock: MockTest = {
      id: 't-g4',
      examId: 'tnpsc-group-4',
      paperId: 'g4-part-a-gs',
      title: 'TNPSC G4 Test',
      sourceLabel: 'Official',
      date: '2026-12-01',
      durationMinutes: 180,
      keyStatus: 'final',
      errorLogs: [],
      attempts: [
        // 2 Tamil questions: 0/2 -> 0% < 40% -> fails qualifying threshold!
        { questionNumber: 1, sectionId: 'g4-part-c-tamil', questionType: 'MCQ', userAnswer: 'A', tentativeKeyAnswer: 'B' },
        { questionNumber: 2, sectionId: 'g4-part-c-tamil', questionType: 'MCQ', userAnswer: 'A', tentativeKeyAnswer: 'C' },
        // 2 GS questions: both right = 3.0 marks, 0 negative for wrong Tamil Qs
        { questionNumber: 3, sectionId: 'g4-part-a-gs', questionType: 'MCQ', userAnswer: 'D', tentativeKeyAnswer: 'D' },
        { questionNumber: 4, sectionId: 'g4-part-a-gs', questionType: 'MCQ', userAnswer: 'B', tentativeKeyAnswer: 'B' },
      ],
    };

    const res = scoreMockTest(mock, schemes);
    expect(res.negativeMarksLost).toBe(0);
    expect(res.netMarks).toBe(3);
    expect(res.qualifyingPassed).toBe(false);
  });

  it('scores GATE CS with 1m/2m MCQ negative marks, zero-negative MSQ/NAT, and MTA final key updates', () => {
    const paper = gateCs.stages[0].papers[0];
    const mock: MockTest = {
      id: 't-gate',
      examId: 'gate-cs',
      paperId: 'gate-cs-paper',
      title: 'GATE CS 2025 Set 1',
      sourceLabel: 'Official GATE Paper',
      date: '2026-12-02',
      durationMinutes: 180,
      keyStatus: 'tentative',
      errorLogs: [],
      attempts: [
        { questionNumber: 1, sectionId: 'gate-cs-paper', questionType: 'MCQ', userAnswer: 'A', tentativeKeyAnswer: 'A', marksCorrect: 1, marksNegative: 1 / 3 },
        { questionNumber: 2, sectionId: 'gate-cs-paper', questionType: 'MCQ', userAnswer: 'B', tentativeKeyAnswer: 'C', marksCorrect: 2, marksNegative: 2 / 3 },
        { questionNumber: 3, sectionId: 'gate-cs-paper', questionType: 'MSQ', userAnswer: 'A,C', tentativeKeyAnswer: 'C, A', marksCorrect: 2, marksNegative: 0 },
        { questionNumber: 4, sectionId: 'gate-cs-paper', questionType: 'MSQ', userAnswer: 'A', tentativeKeyAnswer: 'A, B', marksCorrect: 2, marksNegative: 0 },
        { questionNumber: 5, sectionId: 'gate-cs-paper', questionType: 'NAT', userAnswer: '14.5', tentativeKeyAnswer: '14.4:14.6', marksCorrect: 2, marksNegative: 0 },
        { questionNumber: 6, sectionId: 'gate-cs-paper', questionType: 'NAT', userAnswer: '99', tentativeKeyAnswer: '100', marksCorrect: 1, marksNegative: 0 },
      ],
    };

    const tentativeScore = scoreMockTest(mock, paper);
    // Q1 (+1) + Q2 (-0.667) + Q3 (+2) + Q4 (0) + Q5 (+2) + Q6 (0) = 4.33
    expect(tentativeScore.netMarks).toBeCloseTo(4.33, 2);
    expect(tentativeScore.keyStatus).toBe('tentative');

    // Final key drops Q2 (MTA -> +2 instead of -0.667)
    const finalMock = applyFinalAnswerKey(mock, { 2: 'MTA' });
    const finalScore = scoreMockTest(finalMock, paper);
    expect(finalScore.keyStatus).toBe('final');
    expect(finalScore.droppedOrMtaCount).toBe(1);
    expect(finalScore.netMarks).toBeCloseTo(7.0, 2);
  });

  it('scores UPSC Prelims GS1 (+2 / -0.667) and parses fast CSV/strip pastes', () => {
    const gs1 = upsc.stages[0].papers[0];
    const attempts = parseFastResponsesPaste('1,A,A\n2,B,C\n3,-,D', gs1.id);
    const mock: MockTest = {
      id: 't-upsc',
      examId: 'upsc-cse',
      paperId: gs1.id,
      title: 'UPSC GS1',
      sourceLabel: 'UPSC PYQ',
      date: '2026-12-03',
      durationMinutes: 120,
      keyStatus: 'final',
      attempts,
      errorLogs: [],
    };
    const res = scoreMockTest(mock, gs1);
    // 2 - 0.6667 = 1.33
    expect(res.netMarks).toBeCloseTo(1.33, 2);
    expect(res.skippedCount).toBe(1);
  });
});
