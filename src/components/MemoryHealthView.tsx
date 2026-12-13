import React from 'react';
import type { AppLanguage } from '../config/app';
import { getTranslator, pickText } from '../i18n';
import type { RevisionBudgetSummary } from '../lib/revisionScheduler';

interface MemoryHealthViewProps {
  lang: AppLanguage;
  summary: RevisionBudgetSummary;
  onOverrideDate: (topicId: string, newDate: string) => void;
  onAddRevisionToToday: (topicId: string) => void;
  onClose?: () => void;
}

export const MemoryHealthView: React.FC<MemoryHealthViewProps> = ({
  lang,
  summary,
  onOverrideDate,
  onAddRevisionToToday,
  onClose,
}) => {
  const t = getTranslator(lang);

  return (
    <section className="band">
      <div className="band-header">
        <h2 className="band-sub-title">{t.memoryHealth}</h2>
        {onClose && (
          <button type="button" className="text-link" onClick={onClose}>
            {t.close}
          </button>
        )}
      </div>

      <div className={`guardrail ${summary.fitsInBudget ? '' : 'warn-notice'}`} role="note">
        <span>
          {t.revisionBudget}: {summary.topicsFittingCount}/{summary.totalDueOrFadingCount} due/fading topics fit in{' '}
          {Math.round(summary.availableRevisionMinutes / 60)}h available (need{' '}
          {Math.round(summary.totalRevisionMinutesNeeded / 60)}h).
        </span>
      </div>

      <div className="weak-list">
        {summary.assessments.map((item) => (
          <div key={item.topicId} className="card-box" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <div>
                <div className="weak-name">{pickText(item.title, lang)}</div>
                <div className="weak-evidence">{pickText(item.reason, lang)}</div>
              </div>
              <span className={item.isDue ? 'badge-warn' : item.atRiskBeforeExam ? 'badge-amber' : 'badge-green'}>
                {Math.round(item.estimatedRetention * 100)}%
              </span>
            </div>

            <div style={{ display: 'flex', gap: 6, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-ghost"
                style={{ minHeight: 32, fontSize: 10 }}
                onClick={() => onAddRevisionToToday(item.topicId)}
              >
                + {t.addTargetedRevision} ({item.estimatedRevisionMinutes}m)
              </button>
              <label className="mono" style={{ fontSize: 10, color: 'var(--muted)' }}>
                Override:
                <input
                  type="date"
                  style={{ marginLeft: 4, fontSize: 11, padding: '2px 4px', border: '1px solid var(--hairline)' }}
                  onChange={(e) => {
                    if (e.target.value) onOverrideDate(item.topicId, e.target.value);
                  }}
                />
              </label>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
