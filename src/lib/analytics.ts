import type {
  BilingualText,
  CutoffRecord,
  ErrorReason,
  ExamDefinition,
  Flashcard,
  MarkingScheme,
  MockQuestionAttempt,
  MockTest,
  SyllabusNode,
  TopicProgress,
} from '../types/domain';
import { scoreMockTest } from './mockScoring';

export interface WeakTopicFlag {
  topicId: string;
  title: BilingualText;
  weaknessScore: number; // Higher = needs more attention
  accuracyPct: number;
  attempts: number;
  lowSampleUncertainty: boolean;
  dominantErrorReason?: ErrorReason;
  evidence: BilingualText;
}

export interface ReadinessBand {
  bandLabel: BilingualText;
  recentAvgPct: number;
  cutoffPct: number;
  gapBandPct: [number, number]; // e.g. [-6, +2] uncertainty band
  assumptions: string[];
  cutoffSourceUrl?: string;
  cutoffRetrievalDate?: string;
  cutoffVerificationStatus?: string;
}

export interface AnalyticsSummary {
  testTrends: Array<{
    mockId: string;
    title: string;
    date: string;
    netMarks: number;
    maxMarks: number;
    scorePct: number;
    accuracyPct: number;
    attemptRatePct: number;
    negativeLost: number;
    avgSecondsPerQ: number;
  }>;
  positionDecayPct: { early: number; middle: number; late: number };
  difficultyBreakdown: Record<'easy' | 'medium' | 'hard', { attempts: number; accuracyPct: number }>;
  guessStrategy: {
    guessAttempts: number;
    guessAccuracyPct: number;
    skippingWouldHaveHelped: boolean;
    netDeltaIfSkippedGuesses: number;
  };
  errorBreakdown: Record<ErrorReason, number>;
  weakTopics: WeakTopicFlag[];
  consistencyStdDevPct: number;
  readinessBand: ReadinessBand;
}

export function computeExamAnalytics(params: {
  exam: ExamDefinition;
  mocks: MockTest[];
  topics: SyllabusNode[];
  progressMap: Record<string, TopicProgress>;
  selectedCutoff?: CutoffRecord;
}): AnalyticsSummary {
  const schemes: Record<string, MarkingScheme> = {};
  for (const st of params.exam.stages) {
    for (const p of st.papers) schemes[p.id] = p.markingScheme;
  }

  const sortedMocks = [...params.mocks].sort((a, b) => a.date.localeCompare(b.date));
  const testTrends = sortedMocks.map((m) => {
    const sc = scoreMockTest(m, schemes);
    const timed = m.attempts.filter((a) => (a.timeSeconds ?? 0) > 0);
    const avgSecondsPerQ =
      timed.length > 0
        ? Math.round(timed.reduce((s, a) => s + (a.timeSeconds ?? 0), 0) / timed.length)
        : 0;
    return {
      mockId: m.id,
      title: m.title,
      date: m.date,
      netMarks: sc.netMarks,
      maxMarks: sc.maxMarks,
      scorePct: sc.maxMarks > 0 ? Math.round((sc.netMarks / sc.maxMarks) * 100) : 0,
      accuracyPct: sc.accuracyPct,
      attemptRatePct: sc.attemptRatePct,
      negativeLost: sc.negativeMarksLost,
      avgSecondsPerQ,
    };
  });

  // Position accuracy decay (thirds of paper)
  const posStats: Record<'early' | 'middle' | 'late', [number, number]> = {
    early: [0, 0],
    middle: [0, 0],
    late: [0, 0],
  };
  const diffStats: Record<'easy' | 'medium' | 'hard', [number, number]> = {
    easy: [0, 0],
    medium: [0, 0],
    hard: [0, 0],
  };

  let guessAttempts = 0;
  let guessCorrect = 0;
  let guessNetImpact = 0;

  const errorBreakdown: Record<ErrorReason, number> = {
    concept_gap: 0,
    fact_not_remembered: 0,
    careless_mistake: 0,
    misread: 0,
    time_pressure: 0,
    guessed_wrongly: 0,
    trap_option: 0,
    unknown: 0,
  };

  const topicStats = new Map<
    string,
    { attempts: number; correct: number; wrong: number; lastNResults: boolean[]; errors: ErrorReason[] }
  >();

  for (const m of sortedMocks) {
    for (const el of m.errorLogs) {
      errorBreakdown[el.reason]++;
      if (el.topicId) {
        const entry = topicStats.get(el.topicId) ?? {
          attempts: 0,
          correct: 0,
          wrong: 0,
          lastNResults: [],
          errors: [],
        };
        entry.errors.push(el.reason);
        topicStats.set(el.topicId, entry);
      }
    }

    const totalQ = m.attempts.length || 1;
    for (let i = 0; i < m.attempts.length; i++) {
      const a = m.attempts[i];
      if (a.userAnswer === null) continue;
      const key =
        m.keyStatus === 'final' ? (a.finalKeyAnswer ?? a.tentativeKeyAnswer) : a.tentativeKeyAnswer;
      const isRight = Boolean(key && a.userAnswer.toUpperCase() === key.toUpperCase());

      const ratio = i / totalQ;
      const bucket = ratio < 1 / 3 ? 'early' : ratio < 2 / 3 ? 'middle' : 'late';
      posStats[bucket][0]++;
      if (isRight) posStats[bucket][1]++;

      if (a.difficultyBucket) {
        diffStats[a.difficultyBucket][0]++;
        if (isRight) diffStats[a.difficultyBucket][1]++;
      }

      const scheme = schemes[a.sectionId] ?? Object.values(schemes)[0];
      if (a.confidenceFlag === 'guess') {
        guessAttempts++;
        if (isRight) {
          guessCorrect++;
          guessNetImpact += a.marksCorrect ?? scheme?.correctMarks ?? 1;
        } else {
          guessNetImpact -= a.marksNegative ?? scheme?.negativeMarks ?? 0;
        }
      }

      if (a.topicId) {
        const entry = topicStats.get(a.topicId) ?? {
          attempts: 0,
          correct: 0,
          wrong: 0,
          lastNResults: [],
          errors: [],
        };
        entry.attempts++;
        if (isRight) entry.correct++;
        else entry.wrong++;
        entry.lastNResults.push(isRight);
        topicStats.set(a.topicId, entry);
      }
    }
  }

  const pct = ([tot, ok]: [number, number]) => (tot > 0 ? Math.round((ok / tot) * 100) : 0);

  const weakTopics: WeakTopicFlag[] = [];
  for (const [topicId, st] of topicStats.entries()) {
    if (st.attempts === 0) continue;
    const node = params.topics.find((n) => n.id === topicId);
    if (!node) continue;
    const accuracyPct = Math.round((st.correct / st.attempts) * 100);
    const prog = params.progressMap[topicId];
    const importance = prog?.importance ?? 3;
    const recentSlice = st.lastNResults.slice(-5);
    const recentWrong = recentSlice.filter((r) => !r).length;

    const reasonCounts: Partial<Record<ErrorReason, number>> = {};
    for (const r of st.errors) reasonCounts[r] = (reasonCounts[r] ?? 0) + 1;
    const dominantErrorReason = (Object.entries(reasonCounts).sort(
      (a, b) => (b[1] ?? 0) - (a[1] ?? 0)
    )[0]?.[0] ?? undefined) as ErrorReason | undefined;

    const lowSampleUncertainty = st.attempts < 5;
    const sampleWeight = lowSampleUncertainty ? 0.65 : 1.0;
    const weaknessScore = Number(
      (((100 - accuracyPct) / 100) * importance * sampleWeight + recentWrong * 0.4).toFixed(2)
    );

    if (accuracyPct < 70 || recentWrong >= 2) {
      weakTopics.push({
        topicId,
        title: node.title,
        weaknessScore,
        accuracyPct,
        attempts: st.attempts,
        lowSampleUncertainty,
        dominantErrorReason,
        evidence: {
          en: `${recentWrong} of last ${recentSlice.length} wrong (${accuracyPct}% over ${st.attempts} Qs${
            lowSampleUncertainty ? ', low sample' : ''
          })`,
          ta: `கடைசி ${recentSlice.length} வினாக்களில் ${recentWrong} தவறு (${accuracyPct}% துல்லியம்)`,
        },
      });
    }
  }
  weakTopics.sort((a, b) => b.weaknessScore - a.weaknessScore);

  const recentScores = testTrends.slice(-3).map((t) => t.scorePct);
  const recentAvgPct =
    recentScores.length > 0
      ? Math.round(recentScores.reduce((s, x) => s + x, 0) / recentScores.length)
      : 0;
  const meanAll =
    testTrends.length > 0
      ? testTrends.reduce((s, x) => s + x.scorePct, 0) / testTrends.length
      : 0;
  const variance =
    testTrends.length > 1
      ? testTrends.reduce((s, x) => s + Math.pow(x.scorePct - meanAll, 2), 0) / testTrends.length
      : 0;
  const consistencyStdDevPct = Math.round(Math.sqrt(variance));

  const cutoff = params.selectedCutoff ?? params.exam.cutoffs[0];
  const cutoffPct = cutoff ? Math.round((cutoff.cutoffMarks / cutoff.maxMarks) * 100) : 70;
  const delta = recentAvgPct - cutoffPct;
  const uncertaintyMargin = Math.max(4, consistencyStdDevPct);
  const gapBandPct: [number, number] = [delta - uncertaintyMargin, delta + uncertaintyMargin];

  let bandLabel: BilingualText = { en: 'Building Base', ta: 'அடிப்படை நிலை' };
  if (recentScores.length === 0) {
    bandLabel = { en: 'No mocks yet', ta: 'மாதிரி இல்லை' };
  } else if (delta >= 0) {
    bandLabel = { en: 'Near / Above Ref', ta: 'குறிப்பு நிலைக்கு அருகில்' };
  } else if (delta >= -12) {
    bandLabel = { en: 'Steady', ta: 'சீரானது' };
  } else {
    bandLabel = { en: 'Needs Care', ta: 'கவனம் தேவை' };
  }

  return {
    testTrends,
    positionDecayPct: {
      early: pct(posStats.early),
      middle: pct(posStats.middle),
      late: pct(posStats.late),
    },
    difficultyBreakdown: {
      easy: { attempts: diffStats.easy[0], accuracyPct: pct(diffStats.easy) },
      medium: { attempts: diffStats.medium[0], accuracyPct: pct(diffStats.medium) },
      hard: { attempts: diffStats.hard[0], accuracyPct: pct(diffStats.hard) },
    },
    guessStrategy: {
      guessAttempts,
      guessAccuracyPct: guessAttempts > 0 ? Math.round((guessCorrect / guessAttempts) * 100) : 0,
      skippingWouldHaveHelped: guessNetImpact < 0,
      netDeltaIfSkippedGuesses: Number((-guessNetImpact).toFixed(2)),
    },
    errorBreakdown,
    weakTopics,
    consistencyStdDevPct,
    readinessBand: {
      bandLabel,
      recentAvgPct,
      cutoffPct,
      gapBandPct,
      assumptions: [
        'Compares your recent 3 mock scores (%) against a past reference cut-off.',
        'Depends heavily on paper difficulty, normalization, and exam cycle changes.',
        'Never a rank or selection probability prediction.',
      ],
      cutoffSourceUrl: cutoff?.source.sourceUrl,
      cutoffRetrievalDate: cutoff?.source.retrievalDate,
      cutoffVerificationStatus: cutoff?.source.verificationStatus ?? 'unverified',
    },
  };
}

export interface PracticeQuestion {
  id: string;
  topicId: string;
  prompt: string;
  answer: string;
  sourceKind: 'flashcard' | 'wrong_mock';
}

export function buildPracticeQuiz(params: {
  mode: 'topic' | 'redo_wrong';
  topicId?: string;
  flashcards: Flashcard[];
  mocks: MockTest[];
}): PracticeQuestion[] {
  if (params.mode === 'redo_wrong') {
    const wrongItems: PracticeQuestion[] = [];
    for (const m of params.mocks) {
      const wrongQs: MockQuestionAttempt[] = m.attempts.filter((a) => {
        if (a.userAnswer === null) return false;
        const key = m.keyStatus === 'final' ? (a.finalKeyAnswer ?? a.tentativeKeyAnswer) : a.tentativeKeyAnswer;
        return Boolean(key && a.userAnswer.toUpperCase() !== key.toUpperCase());
      });
      for (const w of wrongQs) {
        const err = m.errorLogs.find((e) => e.questionNumber === w.questionNumber);
        wrongItems.push({
          id: `redo-${m.id}-q${w.questionNumber}`,
          topicId: w.topicId ?? 'general',
          prompt: `${m.title} — Q${w.questionNumber} (Your previous answer: ${w.userAnswer})`,
          answer: `Correct key: ${w.finalKeyAnswer ?? w.tentativeKeyAnswer ?? '?'}${
            err ? ` · Note: ${err.correctionNote}` : ''
          }`,
          sourceKind: 'wrong_mock',
        });
      }
    }
    return wrongItems.slice(0, 15);
  }

  return params.flashcards
    .filter((c) => (!params.topicId || c.topicId === params.topicId) && !c.aiGenerated)
    .slice(0, 15)
    .map((c) => ({
      id: `pq-${c.id}`,
      topicId: c.topicId,
      prompt: c.front,
      answer: c.back,
      sourceKind: 'flashcard',
    }));
}
