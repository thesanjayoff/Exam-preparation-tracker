/**
 * Ethics-approved 8-week user study & weekly non-guilt check-in protocol
 * for >= 15 TNPSC, GATE, and UPSC aspirants (voluntary, informed consent, no rank promises).
 */

export interface StudyParticipantConsent {
  participantCode: string; // Pseudonymous ID (e.g., P01)
  examTrack: 'TNPSC' | 'GATE' | 'UPSC';
  consentedAt: string;
  priorPeriodHoursPerWeek?: number;
  withdrawnAt?: string;
}

export interface WeeklyCheckInRecord {
  participantCode: string;
  weekNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  daysStudied: number;
  restDaysTaken: number;
  mocksLogged: number;
  avgDataEntrySecondsPerSession: number;
  perceivedUsefulness1To5: 1 | 2 | 3 | 4 | 5;
  perceivedStress1To5: 1 | 2 | 3 | 4 | 5;
  noGuiltMotivationRating1To5: 1 | 2 | 3 | 4 | 5;
  unusedFeaturesNoted: string[];
}

export function summarizeUserStudyCohort(
  participants: StudyParticipantConsent[],
  checkIns: WeeklyCheckInRecord[]
) {
  const active = participants.filter((p) => !p.withdrawnAt);
  const avgUsefulness =
    checkIns.length > 0
      ? checkIns.reduce((s, c) => s + c.perceivedUsefulness1To5, 0) / checkIns.length
      : 0;
  const avgStress =
    checkIns.length > 0
      ? checkIns.reduce((s, c) => s + c.perceivedStress1To5, 0) / checkIns.length
      : 0;
  const avgNoGuilt =
    checkIns.length > 0
      ? checkIns.reduce((s, c) => s + c.noGuiltMotivationRating1To5, 0) / checkIns.length
      : 0;
  const avgEntrySec =
    checkIns.length > 0
      ? checkIns.reduce((s, c) => s + c.avgDataEntrySecondsPerSession, 0) / checkIns.length
      : 0;

  return {
    totalParticipants: active.length,
    totalWeeklyCheckIns: checkIns.length,
    avgUsefulness: Number(avgUsefulness.toFixed(2)),
    avgStress: Number(avgStress.toFixed(2)),
    avgNoGuiltMotivation: Number(avgNoGuilt.toFixed(2)),
    avgDataEntrySeconds: Number(avgEntrySec.toFixed(1)),
  };
}
