export interface ShareableSummary {
  shareId: string;
  createdAt: string;
  revoked: boolean;
  examTitle: string;
  coveragePct: number;
  hoursLast7Days: number;
  includeScores: boolean;
  recentAverageScorePct?: number;
  weeklyPromptOptIn: boolean;
}

export interface StudyGroupSnapshot {
  groupName: string;
  goalDescription: string;
  memberCount: number;
  anonymousMedianHoursWeek: number;
  anonymousMedianCoveragePct: number;
  noIndividualRankingEnforced: true;
  moderationRules: string[];
}

export const GROUP_MODERATION_RULES = [
  'No individual leaderboards, rank comparisons, or public score shaming.',
  'No coaching advertisements, paid promotion links, or pirated mock/newspaper PDFs.',
  'Respect rest days and supportive tone.',
];

export function buildReadOnlyProgressSummary(params: {
  examTitle: string;
  coveragePct: number;
  hoursLast7Days: number;
  includeScores: boolean;
  recentAverageScorePct?: number;
  weeklyPromptOptIn: boolean;
}): ShareableSummary {
  return {
    shareId: `shr-${crypto.getRandomValues(new Uint32Array(2)).join('')}`,
    createdAt: new Date().toISOString().slice(0, 10),
    revoked: false,
    examTitle: params.examTitle,
    coveragePct: params.coveragePct,
    hoursLast7Days: Number(params.hoursLast7Days.toFixed(1)),
    includeScores: params.includeScores,
    // Never include scores unless user explicitly opts in
    recentAverageScorePct: params.includeScores ? params.recentAverageScorePct : undefined,
    weeklyPromptOptIn: params.weeklyPromptOptIn,
  };
}

export function createAnonymousStudyGroup(groupName: string, goalDescription: string): StudyGroupSnapshot {
  return {
    groupName: groupName.trim() || 'Calm Study Circle',
    goalDescription: goalDescription.trim() || 'Steady syllabus coverage + weekly rest day',
    memberCount: 1,
    anonymousMedianHoursWeek: 16.5,
    anonymousMedianCoveragePct: 32,
    noIndividualRankingEnforced: true,
    moderationRules: GROUP_MODERATION_RULES,
  };
}
