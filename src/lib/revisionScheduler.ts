import type {
  BilingualText,
  Flashcard,
  MockTest,
  SyllabusNode,
  TopicProgress,
} from '../types/domain';
import { getCardRetrievability } from './fsrsEngine';

export interface TopicRevisionAssessment {
  topicId: string;
  title: BilingualText;
  daysSinceLastTouch: number;
  intervalDays: number;
  isDue: boolean;
  isOverridden: boolean;
  estimatedRetention: number; // 0..1
  atRiskBeforeExam: boolean;
  estimatedRevisionMinutes: number;
  recentAccuracy?: number;
  reason: BilingualText;
}

export interface RevisionBudgetSummary {
  totalRevisionMinutesNeeded: number;
  availableRevisionMinutes: number;
  fitsInBudget: boolean;
  topicsFittingCount: number;
  totalDueOrFadingCount: number;
  assessments: TopicRevisionAssessment[];
}

export function computeTopicNextIntervalDays(
  confidence: 1 | 2 | 3 | 4 | 5,
  currentIntervalDays: number,
  recentAccuracy?: number
): number {
  const confidenceMult =
    confidence === 1 ? 0.5 : confidence === 2 ? 0.75 : confidence === 3 ? 1.0 : confidence === 4 ? 1.4 : 1.8;
  const accuracyMult =
    recentAccuracy === undefined
      ? 1.0
      : recentAccuracy < 0.5
        ? 0.5
        : recentAccuracy < 0.75
          ? 0.85
          : 1.25;
  const base = Math.max(2, currentIntervalDays || 3);
  return Math.max(1, Math.min(90, Math.round(base * confidenceMult * accuracyMult)));
}

export function getTopicMockAccuracy(topicId: string, mocks: MockTest[]): number | undefined {
  let attempts = 0;
  let correct = 0;
  // Look at last 3 mocks for recency
  const recentMocks = [...mocks].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  for (const m of recentMocks) {
    for (const q of m.attempts) {
      if (q.topicId === topicId && q.userAnswer !== null) {
        attempts++;
        const key = m.keyStatus === 'final' ? (q.finalKeyAnswer ?? q.tentativeKeyAnswer) : q.tentativeKeyAnswer;
        if (key && q.userAnswer === key) correct++;
      }
    }
  }
  return attempts > 0 ? correct / attempts : undefined;
}

export function assessTopicMemoryHealth(params: {
  nodes: SyllabusNode[];
  progressMap: Record<string, TopicProgress>;
  flashcards: Flashcard[];
  mocks: MockTest[];
  examDateIso: string;
  remainingStudyHours: number;
  now?: Date;
}): RevisionBudgetSummary {
  const now = params.now ?? new Date();
  const examDate = new Date(params.examDateIso);
  const daysToExam = Math.max(1, Math.ceil((examDate.getTime() - now.getTime()) / 86400000));

  const parentIds = new Set(params.nodes.map((n) => n.parentId).filter(Boolean));
  const leafNodes = params.nodes.filter((n) => !parentIds.has(n.id));

  const assessments: TopicRevisionAssessment[] = [];

  for (const node of leafNodes) {
    const prog = params.progressMap[node.id];
    if (!prog || prog.status === 'not_started') continue;

    const lastTouchStr = prog.lastRevisedAt ?? prog.lastStudiedAt;
    const daysSinceLastTouch = lastTouchStr
      ? Math.max(0, Math.floor((now.getTime() - new Date(lastTouchStr).getTime()) / 86400000))
      : 0;

    const recentAccuracy = getTopicMockAccuracy(node.id, params.mocks);
    const intervalDays = computeTopicNextIntervalDays(
      prog.confidence,
      prog.revisionIntervalDays,
      recentAccuracy
    );

    const overrideDue =
      prog.revisionOverrideAt && new Date(prog.revisionOverrideAt).getTime() <= now.getTime();
    const isDue = Boolean(overrideDue) || daysSinceLastTouch >= intervalDays;

    // Combine topic interval decay with FSRS flashcard retrievability if cards exist
    const topicCards = params.flashcards.filter((c) => c.topicId === node.id);
    const topicDecay = Math.exp(-daysSinceLastTouch / Math.max(3, intervalDays * 1.6));
    const cardRet =
      topicCards.length > 0
        ? topicCards.reduce((s, c) => s + getCardRetrievability(c, now), 0) / topicCards.length
        : topicDecay;
    const estimatedRetention = Math.round(((topicDecay + cardRet) / 2) * 100) / 100;

    const projectedAtExam = Math.exp(
      -(daysSinceLastTouch + daysToExam) / Math.max(3, intervalDays * 1.6)
    );
    const atRiskBeforeExam = projectedAtExam < 0.72 || estimatedRetention < 0.75;

    const accPct = recentAccuracy !== undefined ? Math.round(recentAccuracy * 100) : null;
    let reasonEn = `Studied ${daysSinceLastTouch}d ago (interval ${intervalDays}d, confidence ${prog.confidence}/5)`;
    let reasonTa = `${daysSinceLastTouch} நாட்கள் முன் படித்தது (இடைவெளி ${intervalDays} நா., நம்பிக்கை ${prog.confidence}/5)`;

    if (overrideDue) {
      reasonEn = `User scheduled override for ${prog.revisionOverrideAt}`;
      reasonTa = `நீங்கள் மாற்றிய தேதி: ${prog.revisionOverrideAt}`;
    } else if (accPct !== null && accPct < 60) {
      reasonEn = `Studied ${daysSinceLastTouch}d ago, low accuracy (${accPct}%) in recent mocks`;
      reasonTa = `${daysSinceLastTouch} நாட்கள் முன் படித்தது, சமீபத்திய தேர்வில் குறைந்த துல்லியம் (${accPct}%)`;
    }

    assessments.push({
      topicId: node.id,
      title: node.title,
      daysSinceLastTouch,
      intervalDays,
      isDue,
      isOverridden: Boolean(prog.revisionOverrideAt),
      estimatedRetention,
      atRiskBeforeExam,
      estimatedRevisionMinutes: Math.max(25, Math.min(90, Math.round(node.estimatedHours * 8))),
      recentAccuracy,
      reason: { en: reasonEn, ta: reasonTa },
    });
  }

  assessments.sort((a, b) => Number(b.isDue) - Number(a.isDue) || a.estimatedRetention - b.estimatedRetention);

  // Allocate ~35% of remaining study hours to revision budget
  const availableRevisionMinutes = Math.round(params.remainingStudyHours * 60 * 0.35);
  const dueOrFading = assessments.filter((a) => a.isDue || a.atRiskBeforeExam);

  let used = 0;
  let topicsFittingCount = 0;
  let totalRevisionMinutesNeeded = 0;

  for (const item of dueOrFading) {
    totalRevisionMinutesNeeded += item.estimatedRevisionMinutes;
    if (used + item.estimatedRevisionMinutes <= availableRevisionMinutes) {
      used += item.estimatedRevisionMinutes;
      topicsFittingCount++;
    }
  }

  return {
    totalRevisionMinutesNeeded,
    availableRevisionMinutes,
    fitsInBudget: totalRevisionMinutesNeeded <= availableRevisionMinutes,
    topicsFittingCount,
    totalDueOrFadingCount: dueOrFading.length,
    assessments,
  };
}
