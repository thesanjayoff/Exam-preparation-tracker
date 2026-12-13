import type {
  ExamPaper,
  MarkingScheme,
  MockQuestionAttempt,
  MockTest,
} from '../types/domain';

export interface SectionScore {
  sectionId: string;
  totalQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  positiveMarks: number;
  negativeMarksLost: number;
  netMarks: number;
  maxMarks: number;
  accuracyPct: number;
}

export interface TopicScore {
  topicId: string;
  attempted: number;
  correct: number;
  wrong: number;
  accuracyPct: number;
}

export interface MockScoreResult {
  netMarks: number;
  maxMarks: number;
  positiveMarks: number;
  negativeMarksLost: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  droppedOrMtaCount: number;
  attemptRatePct: number;
  accuracyPct: number;
  keyStatus: 'tentative' | 'final';
  qualifyingPassed: boolean;
  qualifyingNote?: string;
  bySection: Record<string, SectionScore>;
  byTopic: Record<string, TopicScore>;
}

function normalizeMultiAnswer(ans: string): string {
  return ans
    .split(/[,;\s]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean)
    .sort()
    .join(',');
}

function isAnswerMatch(
  attempt: MockQuestionAttempt,
  keyRaw: string
): 'correct' | 'wrong' | 'mta' {
  const key = keyRaw.trim().toUpperCase();
  if (key === 'MTA' || key === 'DROP' || key === '*') {
    return 'mta'; // Marks-To-All / dropped question in official final key
  }
  const user = (attempt.userAnswer ?? '').trim();
  if (!user) return 'wrong';

  if (attempt.questionType === 'MSQ') {
    return normalizeMultiAnswer(user) === normalizeMultiAnswer(key) ? 'correct' : 'wrong';
  }
  if (attempt.questionType === 'NAT') {
    // Support range "12.4:12.6" or exact numeric within 0.01 tolerance
    const uNum = Number(user);
    if (Number.isNaN(uNum)) return 'wrong';
    if (key.includes(':')) {
      const [lo, hi] = key.split(':').map(Number);
      return uNum >= lo && uNum <= hi ? 'correct' : 'wrong';
    }
    const kNum = Number(key);
    return !Number.isNaN(kNum) && Math.abs(uNum - kNum) <= 0.01 ? 'correct' : 'wrong';
  }
  return user.toUpperCase() === key ? 'correct' : 'wrong';
}

export function scoreMockTest(
  mock: MockTest,
  paperOrSchemes: ExamPaper | Record<string, MarkingScheme>
): MockScoreResult {
  const getScheme = (sectionId: string): MarkingScheme => {
    if ('markingScheme' in paperOrSchemes) {
      return paperOrSchemes.markingScheme;
    }
    const first = Object.values(paperOrSchemes)[0];
    return paperOrSchemes[sectionId] ?? first;
  };

  let positiveMarks = 0;
  let negativeMarksLost = 0;
  let maxMarks = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let skippedCount = 0;
  let droppedOrMtaCount = 0;

  const bySection: Record<string, SectionScore> = {};
  const byTopic: Record<string, TopicScore> = {};

  for (const attempt of mock.attempts) {
    const scheme = getScheme(attempt.sectionId);
    const qCorrectMarks = attempt.marksCorrect ?? scheme.correctMarks;
    let qNegativeMarks = attempt.marksNegative ?? scheme.negativeMarks;
    if (attempt.questionType === 'MSQ' && scheme.msqZeroNegative) qNegativeMarks = 0;
    if (attempt.questionType === 'NAT' && scheme.natZeroNegative) qNegativeMarks = 0;

    maxMarks += qCorrectMarks;

    if (!bySection[attempt.sectionId]) {
      bySection[attempt.sectionId] = {
        sectionId: attempt.sectionId,
        totalQuestions: 0,
        attempted: 0,
        correct: 0,
        wrong: 0,
        skipped: 0,
        positiveMarks: 0,
        negativeMarksLost: 0,
        netMarks: 0,
        maxMarks: 0,
        accuracyPct: 0,
      };
    }
    const sec = bySection[attempt.sectionId];
    sec.totalQuestions++;
    sec.maxMarks += qCorrectMarks;

    const key =
      mock.keyStatus === 'final'
        ? (attempt.finalKeyAnswer ?? attempt.tentativeKeyAnswer)
        : attempt.tentativeKeyAnswer;

    if (attempt.userAnswer === null || attempt.userAnswer.trim() === '') {
      // Even if skipped, MTA awards marks in official GATE/TNPSC/UPSC revisions where applicable
      if (key && ['MTA', 'DROP', '*'].includes(key.trim().toUpperCase())) {
        droppedOrMtaCount++;
        positiveMarks += qCorrectMarks;
        sec.positiveMarks += qCorrectMarks;
      } else {
        skippedCount++;
        sec.skipped++;
      }
      continue;
    }

    sec.attempted++;
    const verdict = key ? isAnswerMatch(attempt, key) : 'wrong';

    if (attempt.topicId && !byTopic[attempt.topicId]) {
      byTopic[attempt.topicId] = {
        topicId: attempt.topicId,
        attempted: 0,
        correct: 0,
        wrong: 0,
        accuracyPct: 0,
      };
    }
    if (attempt.topicId) byTopic[attempt.topicId].attempted++;

    if (verdict === 'mta') {
      droppedOrMtaCount++;
      positiveMarks += qCorrectMarks;
      sec.positiveMarks += qCorrectMarks;
    } else if (verdict === 'correct') {
      correctCount++;
      sec.correct++;
      positiveMarks += qCorrectMarks;
      sec.positiveMarks += qCorrectMarks;
      if (attempt.topicId) byTopic[attempt.topicId].correct++;
    } else {
      wrongCount++;
      sec.wrong++;
      negativeMarksLost += qNegativeMarks;
      sec.negativeMarksLost += qNegativeMarks;
      if (attempt.topicId) byTopic[attempt.topicId].wrong++;
    }
  }

  for (const sec of Object.values(bySection)) {
    sec.netMarks = Number((sec.positiveMarks - sec.negativeMarksLost).toFixed(2));
    sec.accuracyPct = sec.attempted > 0 ? Math.round((sec.correct / sec.attempted) * 100) : 0;
  }

  for (const top of Object.values(byTopic)) {
    top.accuracyPct = top.attempted > 0 ? Math.round((top.correct / top.attempted) * 100) : 0;
  }

  const netMarks = Number((positiveMarks - negativeMarksLost).toFixed(2));
  const attemptedTotal = correctCount + wrongCount;
  const attemptRatePct =
    mock.attempts.length > 0 ? Math.round((attemptedTotal / mock.attempts.length) * 100) : 0;
  const accuracyPct = attemptedTotal > 0 ? Math.round((correctCount / attemptedTotal) * 100) : 0;

  let qualifyingPassed = true;
  let qualifyingNote: string | undefined;

  for (const sec of Object.values(bySection)) {
    const scheme = getScheme(sec.sectionId);
    if (scheme.qualifyingMinPercent && sec.maxMarks > 0) {
      const pct = (sec.netMarks / sec.maxMarks) * 100;
      if (pct < scheme.qualifyingMinPercent) {
        qualifyingPassed = false;
        qualifyingNote = `Section ${sec.sectionId} scored ${pct.toFixed(1)}% (< ${scheme.qualifyingMinPercent}% qualifying minimum).`;
      }
    }
  }

  return {
    netMarks,
    maxMarks: Number(maxMarks.toFixed(2)),
    positiveMarks: Number(positiveMarks.toFixed(2)),
    negativeMarksLost: Number(negativeMarksLost.toFixed(2)),
    correctCount,
    wrongCount,
    skippedCount,
    droppedOrMtaCount,
    attemptRatePct,
    accuracyPct,
    keyStatus: mock.keyStatus,
    qualifyingPassed,
    qualifyingNote,
    bySection,
    byTopic,
  };
}

/**
 * Parses quick pasted responses / CSV rows:
 * Supports "1,A,B" (qNum, userAns, keyAns) or whitespace-separated tokens "A B - C D".
 */
export function parseFastResponsesPaste(
  raw: string,
  sectionId: string
): MockQuestionAttempt[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  // Single-line compact token stream: "A B - D C"
  if (lines.length === 1 && !lines[0].includes(',')) {
    const tokens = lines[0].split(/\s+/);
    return tokens.map((tok, idx) => ({
      questionNumber: idx + 1,
      sectionId,
      questionType: 'MCQ',
      userAnswer: tok === '-' || tok.toUpperCase() === 'SKIP' ? null : tok.toUpperCase(),
      tentativeKeyAnswer: null,
    }));
  }

  return lines
    .filter((l) => !l.toLowerCase().startsWith('q'))
    .map((line, idx) => {
      const [qStr, ans = '', key = '', topicId = ''] = line.split(/[,\t]/).map((s) => s.trim());
      const qNum = Number(qStr) || idx + 1;
      const cleanAns = ans === '-' || ans.toUpperCase() === 'SKIP' || ans === '' ? null : ans.toUpperCase();
      return {
        questionNumber: qNum,
        sectionId,
        topicId: topicId || undefined,
        questionType: 'MCQ',
        userAnswer: cleanAns,
        tentativeKeyAnswer: key ? key.toUpperCase() : null,
      };
    });
}

export function applyFinalAnswerKey(
  mock: MockTest,
  finalKeyMap: Record<number, string>
): MockTest {
  return {
    ...mock,
    keyStatus: 'final',
    attempts: mock.attempts.map((a) => ({
      ...a,
      finalKeyAnswer: finalKeyMap[a.questionNumber] ?? a.finalKeyAnswer ?? a.tentativeKeyAnswer,
    })),
  };
}
