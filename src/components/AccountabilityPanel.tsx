import React, { useState } from 'react';
import type { AppLanguage } from '../config/app';
import { getTranslator } from '../i18n';
import {
  buildReadOnlyProgressSummary,
  createAnonymousStudyGroup,
  GROUP_MODERATION_RULES,
  type ShareableSummary,
  type StudyGroupSnapshot,
} from '../lib/accountability';

interface AccountabilityPanelProps {
  lang: AppLanguage;
  examTitle: string;
  coveragePct: number;
  hoursLast7Days: number;
  recentAverageScorePct?: number;
}

export const AccountabilityPanel: React.FC<AccountabilityPanelProps> = ({
  lang,
  examTitle,
  coveragePct,
  hoursLast7Days,
  recentAverageScorePct,
}) => {
  const t = getTranslator(lang);
  const [includeScores, setIncludeScores] = useState(false);
  const [weeklyOptIn, setWeeklyOptIn] = useState(false);
  const [share, setShare] = useState<ShareableSummary | null>(null);
  const [groupName, setGroupName] = useState('');
  const [groupGoal, setGroupGoal] = useState('');
  const [group, setGroup] = useState<StudyGroupSnapshot | null>(null);

  const handleGenerate = () => {
    setShare(
      buildReadOnlyProgressSummary({
        examTitle,
        coveragePct,
        hoursLast7Days,
        includeScores,
        recentAverageScorePct,
        weeklyPromptOptIn: weeklyOptIn,
      })
    );
  };

  return (
    <section className="band">
      <div className="band-header">
        <h2 className="band-title">{t.sharingTitle}</h2>
        <span className="badge-neutral">Private by default</span>
      </div>

      <div className="guardrail" role="note">
        <span>
          No public rankings or individual leaderboards. Read-only summaries share coverage &amp; hours only unless you explicitly include scores.
        </span>
      </div>

      <div className="card-box">
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, marginBottom: 6 }}>
          <input
            type="checkbox"
            checked={includeScores}
            onChange={(e) => setIncludeScores(e.target.checked)}
          />
          <span>Opt-in: include mock average score in summary</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, marginBottom: 10 }}>
          <input
            type="checkbox"
            checked={weeklyOptIn}
            onChange={(e) => setWeeklyOptIn(e.target.checked)}
          />
          <span>Opt-in: weekly review prompt &amp; partner check-in reminder</span>
        </label>

        <button type="button" className="btn-primary" style={{ width: '100%' }} onClick={handleGenerate}>
          Generate Revocable Read-Only Summary
        </button>

        {share && (
          <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--hairline)' }}>
            <div className="mono" style={{ fontSize: 11 }}>
              Status: {share.revoked ? 'REVOKED' : `ACTIVE (${share.shareId})`}
            </div>
            {!share.revoked && (
              <>
                <pre
                  tabIndex={0}
                  style={{ fontSize: 11, whiteSpace: 'pre-wrap', marginTop: 4, marginBottom: 6 }}
                >
                  {JSON.stringify(share, null, 2)}
                </pre>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setShare({ ...share, revoked: true })}
                >
                  Revoke Link Immediately
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="card-box" style={{ marginBottom: 0 }}>
        <strong style={{ display: 'block', marginBottom: 6 }}>
          Small Study Group (Anonymous Aggregate Stats Only)
        </strong>
        <div className="field">
          <label htmlFor="grp-name">Group Name</label>
          <input
            id="grp-name"
            className="input"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="e.g. Chennai Group 4 Peer Circle"
          />
        </div>
        <div className="field">
          <label htmlFor="grp-goal">Shared Goal</label>
          <input
            id="grp-goal"
            className="input"
            value={groupGoal}
            onChange={(e) => setGroupGoal(e.target.value)}
            placeholder="e.g. 15h/week + Sunday rest"
          />
        </div>
        <button
          type="button"
          className="btn-ghost"
          style={{ width: '100%', marginBottom: 8 }}
          onClick={() => setGroup(createAnonymousStudyGroup(groupName, groupGoal))}
        >
          Create Private Group Snapshot
        </button>

        {group && (
          <div className="mono" style={{ fontSize: 11, color: 'var(--label)', marginBottom: 6 }}>
            {group.groupName} · Median {group.anonymousMedianHoursWeek}h/wk ·{' '}
            {group.anonymousMedianCoveragePct}% coverage (No individual ranks)
          </div>
        )}

        <ul style={{ paddingLeft: 18, fontSize: 11.5, color: 'var(--muted)' }}>
          {GROUP_MODERATION_RULES.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      </div>
    </section>
  );
};
