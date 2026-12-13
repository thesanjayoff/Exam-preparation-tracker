import React, { useState } from 'react';
import type { AppLanguage } from '../config/app';
import { getTranslator, pickText } from '../i18n';
import type { AnalyticsSummary, PracticeQuestion } from '../lib/analytics';
import { ERROR_REASON_LABELS } from '../lib/questionTagging';
import type { ErrorReason } from '../types/domain';

interface AnalyticsViewProps {
  lang: AppLanguage;
  summary: AnalyticsSummary;
  onAddWeakToPlan: (topicId: string) => void;
  onStartPractice: (mode: 'topic' | 'redo_wrong', topicId?: string) => void;
  practiceQuestions: PracticeQuestion[];
  onClosePractice: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  lang,
  summary,
  onAddWeakToPlan,
  onStartPractice,
  practiceQuestions,
  onClosePractice,
}) => {
  const t = getTranslator(lang);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  return (
    <section className="band">
      <div className="band-header">
        <h2 className="band-title">{t.analytics}</h2>
        <span className="badge-neutral">StdDev ±{summary.consistencyStdDevPct}%</span>
      </div>

      {/* Readiness Band */}
      <div className="card-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <strong>
            Readiness Band: {pickText(summary.readinessBand.bandLabel, lang)}
          </strong>
          <span className="mono" style={{ fontSize: 11 }}>
            Avg {summary.readinessBand.recentAvgPct}% vs Ref {summary.readinessBand.cutoffPct}% (Band{' '}
            {summary.readinessBand.gapBandPct[0]}% to {summary.readinessBand.gapBandPct[1]}%)
          </span>
        </div>
        <ul style={{ paddingLeft: 18, fontSize: 12, color: 'var(--label)' }}>
          {summary.readinessBand.assumptions.map((a, idx) => (
            <li key={idx}>{a}</li>
          ))}
        </ul>
        {summary.readinessBand.cutoffSourceUrl && (
          <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', marginTop: 6 }}>
            Cut-off status: {summary.readinessBand.cutoffVerificationStatus} ·{' '}
            <a href={summary.readinessBand.cutoffSourceUrl} target="_blank" rel="noopener noreferrer">
              Source ({summary.readinessBand.cutoffRetrievalDate})
            </a>
          </div>
        )}
      </div>

      {/* Practice Tools */}
      <div className="chip-row">
        <button
          type="button"
          className="btn-primary"
          onClick={() => onStartPractice('redo_wrong')}
        >
          {t.redoWrong}
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => onStartPractice('topic')}
        >
          {t.practiceTools}
        </button>
      </div>

      {practiceQuestions.length > 0 && (
        <div className="card-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <strong>Practice Session ({practiceQuestions.length})</strong>
            <button type="button" className="text-link" onClick={onClosePractice}>
              {t.close}
            </button>
          </div>
          {practiceQuestions.map((pq) => (
            <div key={pq.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--hairline)' }}>
              <div style={{ fontSize: 13.5, fontWeight: 500 }}>{pq.prompt}</div>
              {revealedIds[pq.id] ? (
                <div className="mono" style={{ fontSize: 12, color: 'var(--green)', marginTop: 4 }}>
                  {pq.answer}
                </div>
              ) : (
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setRevealedIds((r) => ({ ...r, [pq.id]: true }))}
                >
                  {t.showAnswer}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Position Decay & Guess Strategy */}
      <div className="card-box">
        <div className="mono" style={{ fontSize: 11, marginBottom: 4 }}>
          Paper position accuracy: Early {summary.positionDecayPct.early}% · Middle{' '}
          {summary.positionDecayPct.middle}% · Late {summary.positionDecayPct.late}%
        </div>
        <div className="mono" style={{ fontSize: 11, color: 'var(--label)' }}>
          Guesses: {summary.guessStrategy.guessAttempts} ({summary.guessStrategy.guessAccuracyPct}% right) ·{' '}
          {summary.guessStrategy.skippingWouldHaveHelped
            ? `Skipping guesses would save +${summary.guessStrategy.netDeltaIfSkippedGuesses} marks`
            : 'Guessing is net neutral/positive'}
        </div>
      </div>

      {/* Weak Topics Ranked */}
      <h3 className="band-sub-title" style={{ marginBottom: 8 }}>
        {t.weakAndFading}
      </h3>
      <div className="weak-list" style={{ marginBottom: 14 }}>
        {summary.weakTopics.map((wt) => (
          <div key={wt.topicId} className="weak-row">
            <div className="weak-info">
              <span className="weak-name">{pickText(wt.title, lang)}</span>
              <span className="weak-evidence">{pickText(wt.evidence, lang)}</span>
            </div>
            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 32, fontSize: 10 }}
              onClick={() => onAddWeakToPlan(wt.topicId)}
            >
              + {t.addTargetedRevision}
            </button>
          </div>
        ))}
      </div>

      {/* Error Breakdown */}
      <h3 className="band-sub-title" style={{ marginBottom: 8 }}>
        {t.errorLogTitle} Breakdown
      </h3>
      <div className="chip-row" style={{ marginBottom: 0 }}>
        {(Object.entries(summary.errorBreakdown) as Array<[ErrorReason, number]>)
          .filter(([, cnt]) => cnt > 0)
          .map(([reason, cnt]) => (
            <span key={reason} className="badge-neutral">
              {pickText(ERROR_REASON_LABELS[reason], lang)}: {cnt}
            </span>
          ))}
      </div>
    </section>
  );
};
