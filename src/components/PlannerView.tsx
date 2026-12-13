import React, { useMemo, useState } from 'react';
import { APP_CONFIG, type AppLanguage } from '../config/app';
import { getTranslator, pickText } from '../i18n';
import { replanAfterMissedDays } from '../lib/planner';
import type {
  PlannerConfig,
  StudySession,
  SyllabusNode,
  TopicProgress,
} from '../types/domain';

interface PlannerViewProps {
  lang: AppLanguage;
  config: PlannerConfig;
  nodes: SyllabusNode[];
  progressMap: Record<string, TopicProgress>;
  sessions: StudySession[];
  onUpdateConfig: (next: PlannerConfig) => void;
  onApplyPlanBlocks: (blocks: ReturnType<typeof replanAfterMissedDays>['blocks']) => void;
}

export const PlannerView: React.FC<PlannerViewProps> = ({
  lang,
  config,
  nodes,
  progressMap,
  sessions,
  onUpdateConfig,
  onApplyPlanBlocks,
}) => {
  const t = getTranslator(lang);
  const [missedInput, setMissedInput] = useState('1');
  const [leaveDate, setLeaveDate] = useState('');
  const [leaveReason, setLeaveReason] = useState('');

  const todayIso = new Date().toISOString().slice(0, 10);
  const preview = useMemo(() => {
    const missedCount = Math.max(0, Number(missedInput) || 0);
    const missedDates = Array.from({ length: missedCount }, (_, i) => `missed-${i}`);
    return replanAfterMissedDays({
      todayIso,
      missedDates,
      config,
      nodes,
      progressMap,
      recentSessions: sessions,
    });
  }, [todayIso, missedInput, config, nodes, progressMap, sessions]);

  return (
    <section className="band">
      <div className="band-header">
        <h2 className="band-title">{t.plannerTitle}</h2>
      </div>

      <div className="guardrail" role="note">
        <span>
          {preview.replanSummary ? pickText(preview.replanSummary, lang) : t.guardrailBanner}
        </span>
      </div>

      {preview.honestWarning && (
        <div className="guardrail warn-notice" role="alert">
          <span>{pickText(preview.honestWarning, lang)}</span>
        </div>
      )}

      <div className="card-box">
        <div className="field">
          <label htmlFor="plan-target-date">Target Date</label>
          <input
            id="plan-target-date"
            type="date"
            className="input"
            value={config.targetDate}
            onChange={(e) => onUpdateConfig({ ...config, targetDate: e.target.value })}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div className="field">
            <label htmlFor="plan-wkday">Weekday hrs</label>
            <input
              id="plan-wkday"
              type="number"
              step={0.5}
              min={0.5}
              max={APP_CONFIG.maxDailyHoursHardCap}
              className="input"
              value={config.weekdayHours}
              onChange={(e) =>
                onUpdateConfig({ ...config, weekdayHours: Number(e.target.value) || 2 })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="plan-wknd">Weekend hrs</label>
            <input
              id="plan-wknd"
              type="number"
              step={0.5}
              min={0.5}
              max={APP_CONFIG.maxDailyHoursHardCap}
              className="input"
              value={config.weekendHours}
              onChange={(e) =>
                onUpdateConfig({ ...config, weekendHours: Number(e.target.value) || 3 })
              }
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div className="field">
            <label htmlFor="plan-cap">Daily Cap (max {APP_CONFIG.maxDailyHoursHardCap}h)</label>
            <input
              id="plan-cap"
              type="number"
              min={2}
              max={APP_CONFIG.maxDailyHoursHardCap}
              className="input"
              value={config.dailyHardCapHours}
              onChange={(e) =>
                onUpdateConfig({
                  ...config,
                  dailyHardCapHours: Math.min(
                    APP_CONFIG.maxDailyHoursHardCap,
                    Math.max(2, Number(e.target.value) || 8)
                  ),
                })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="plan-rest">Weekly Rest Day</label>
            <select
              id="plan-rest"
              className="select"
              value={config.restDayOfWeek}
              onChange={(e) =>
                onUpdateConfig({ ...config, restDayOfWeek: Number(e.target.value) })
              }
            >
              <option value={0}>Sunday</option>
              <option value={6}>Saturday</option>
              <option value={3}>Wednesday</option>
              <option value={-1}>Flexible (none fixed)</option>
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="plan-missed">Simulate / Rebalance Missed Days</label>
          <input
            id="plan-missed"
            type="number"
            min={0}
            max={30}
            className="input"
            value={missedInput}
            onChange={(e) => setMissedInput(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
          <input
            type="date"
            aria-label="Leave or exception date"
            className="input"
            value={leaveDate}
            onChange={(e) => setLeaveDate(e.target.value)}
          />
          <input
            type="text"
            aria-label="Leave reason"
            className="input"
            placeholder="Festival / Travel"
            value={leaveReason}
            onChange={(e) => setLeaveReason(e.target.value)}
          />
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              if (!leaveDate) return;
              onUpdateConfig({
                ...config,
                exceptions: [
                  ...config.exceptions,
                  { date: leaveDate, reason: leaveReason || 'Leave', availableHours: 0 },
                ],
              });
              setLeaveDate('');
              setLeaveReason('');
            }}
          >
            + Leave
          </button>
        </div>

        <div className="mono" style={{ fontSize: 11, color: 'var(--label)', marginBottom: 10 }}>
          Covered: {preview.coveredTopicCount}/{preview.totalRemainingTopicCount} remaining topics ·{' '}
          {preview.totalPlannedHours}h scheduled ({preview.plannedRevisionCycles} revision blocks)
        </div>

        <button
          type="button"
          className="btn-primary"
          style={{ width: '100%' }}
          onClick={() => onApplyPlanBlocks(preview.blocks)}
        >
          Apply Rebalanced Plan to Today &amp; Upcoming Days
        </button>
      </div>
    </section>
  );
};
