import React, { useEffect, useState } from 'react';
import type { AppLanguage, AppTab } from '../config/app';
import { getTranslator, pickText } from '../i18n';
import type { BilingualText, PlannedBlock, StudySession } from '../types/domain';
import { PauseIcon, PlayIcon, ShieldIcon } from './Icons';

interface TodayViewProps {
  lang: AppLanguage;
  blocks: PlannedBlock[];
  dailyAvailableHours: number;
  dailyHardCapHours: number;
  isRestDay: boolean;
  syllabusCoveragePct: number;
  dueCardsCount: number;
  memoryHealthPct: number;
  readinessLabel: BilingualText;
  weakItems: Array<{
    topicId: string;
    name: string;
    evidence: string;
    badgeText: string;
    badgeTone: 'warn' | 'amber';
  }>;
  onLogSession: (session: Omit<StudySession, 'id'>, blockId?: string) => void;
  onCycleHours: () => void;
  onNavigate: (tab: AppTab, subScreen?: string) => void;
  onAddWeakToPlan: (topicId: string) => void;
  defaultFocusMinutes: number;
  breakMinutes: number;
}

export const TodayView: React.FC<TodayViewProps> = ({
  lang,
  blocks,
  dailyAvailableHours,
  dailyHardCapHours,
  isRestDay,
  syllabusCoveragePct,
  dueCardsCount,
  memoryHealthPct,
  readinessLabel,
  weakItems,
  onLogSession,
  onCycleHours,
  onNavigate,
  onAddWeakToPlan,
  defaultFocusMinutes,
  breakMinutes,
}) => {
  const t = getTranslator(lang);
  const activeBlock = blocks.find((b) => b.status === 'planned') ?? blocks[0];
  const initialSeconds = (activeBlock?.minutes ?? defaultFocusMinutes) * 60;

  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [isBreakMode, setIsBreakMode] = useState(false);
  const [statusLabel, setStatusLabel] = useState<string | null>(null);
  const [showSkipReasons, setShowSkipReasons] = useState(false);
  const [showReflection, setShowReflection] = useState(false);
  const [wentWell, setWentWell] = useState('');
  const [reviseTomorrow, setReviseTomorrow] = useState('');
  const [reflectionNotice, setReflectionNotice] = useState(false);
  const [addedWeakIds, setAddedWeakIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          if (!isBreakMode) {
            setIsBreakMode(true);
            setStatusLabel(t.inBreak);
            return breakMinutes * 60;
          }
          setIsBreakMode(false);
          return initialSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, isBreakMode, breakMinutes, initialSeconds, t.inBreak]);

  const formatClock = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  const handleResolve = (outcome: 'done' | 'partial' | 'skip', skipReason?: string) => {
    setIsRunning(false);
    setIsBreakMode(false);
    setShowSkipReasons(false);

    const plannedMin = activeBlock?.minutes ?? defaultFocusMinutes;
    const elapsedMin = Math.max(1, Math.round((initialSeconds - secondsLeft) / 60));
    const actualMinutes =
      outcome === 'done'
        ? Math.max(elapsedMin, plannedMin)
        : outcome === 'partial'
          ? Math.max(10, elapsedMin)
          : 0;

    if (activeBlock) {
      onLogSession(
        {
          examId: 'active',
          topicId: activeBlock.topicId ?? 'general',
          date: todayStr,
          startedAt: new Date().toISOString(),
          plannedMinutes: plannedMin,
          actualMinutes,
          outcome,
          skipReason,
        },
        activeBlock.id
      );
    }

    setStatusLabel(
      outcome === 'done' ? t.markedDone : outcome === 'partial' ? t.markedPartial : t.markedSkipped
    );
    setSecondsLeft(plannedMin * 60);
  };

  const saveReflection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wentWell.trim() && !reviseTomorrow.trim()) return;
    onLogSession({
      examId: 'active',
      topicId: activeBlock?.topicId ?? 'reflection',
      date: todayStr,
      startedAt: new Date().toISOString(),
      plannedMinutes: 0,
      actualMinutes: 0,
      outcome: 'done',
      reflectionWell: wentWell.trim(),
      reflectionTomorrow: reviseTomorrow.trim(),
    });
    setWentWell('');
    setReviseTomorrow('');
    setReflectionNotice(true);
    window.setTimeout(() => setReflectionNotice(false), 3000);
  };

  const remainingQueue = blocks.filter((b) => b.id !== activeBlock?.id);
  const overCap = dailyAvailableHours > dailyHardCapHours;

  return (
    <div id="view-today">
      <section className="band">
        <div className="band-header">
          <h1 className="band-title">{t.todayPlan}</h1>
          <button className="hours-chip" type="button" onClick={onCycleHours}>
            {isRestDay ? t.restDayLabel : `${dailyAvailableHours} ${t.availHoursSuffix}`}
          </button>
        </div>

        <div className={`guardrail ${overCap ? 'warn-notice' : ''}`} role="note">
          <ShieldIcon size={14} />
          <span>{overCap ? t.dailyCapWarning : t.guardrailBanner}</span>
        </div>

        {activeBlock ? (
          <div className="session-card">
            <div className="session-top">
              <div>
                <div className="session-tag">
                  {statusLabel ??
                    (isRunning
                      ? isBreakMode
                        ? t.inBreak
                        : t.inSession
                      : `${t.upNext} · ${activeBlock.minutes} MIN`)}
                </div>
                <div className="session-topic">{pickText(activeBlock.title, lang)}</div>
                <div className="plan-row-sub" style={{ marginTop: 4 }}>
                  {pickText(activeBlock.reason, lang)}
                </div>
              </div>
              <div className="timer-display" aria-live="off">
                {formatClock(secondsLeft)}
              </div>
            </div>

            <div className="session-actions">
              <button
                className={`btn-primary ${isRunning ? 'running' : ''}`}
                type="button"
                onClick={() => {
                  setStatusLabel(null);
                  setIsRunning((r) => !r);
                }}
              >
                {isRunning ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
                <span>{isRunning ? t.pauseSession : t.startSession}</span>
              </button>
              <button className="btn-ghost" type="button" onClick={() => handleResolve('done')}>
                {t.done}
              </button>
              <button className="btn-ghost" type="button" onClick={() => handleResolve('partial')}>
                {t.partial}
              </button>
              <button
                className="btn-ghost"
                type="button"
                onClick={() => setShowSkipReasons((s) => !s)}
                aria-expanded={showSkipReasons}
              >
                {t.skip}
              </button>
            </div>

            {showSkipReasons && (
              <div className="card-box" style={{ marginTop: 10, marginBottom: 0 }}>
                <div className="mono" style={{ fontSize: 10.5, color: 'var(--label)', marginBottom: 6 }}>
                  {t.skipReasonPrompt}
                </div>
                <div className="chip-row" style={{ marginBottom: 0 }}>
                  {Object.entries(t.skipReasons).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className="btn-ghost"
                      style={{ minHeight: 34 }}
                      onClick={() => handleResolve('skip', key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="card-box">
            {lang === 'ta'
              ? 'இன்றைய அமர்வுகள் அனைத்தும் முடிந்தன — நன்றாக ஓய்வெடுங்கள்.'
              : 'All planned sessions for today are wrapped up — take restful downtime.'}
          </div>
        )}

        <div className="plan-list">
          {remainingQueue.map((blk, idx) => (
            <div
              key={blk.id}
              className={`plan-row ${blk.status === 'done' ? 'completed' : idx === 0 && blk.status === 'planned' ? 'due' : ''}`}
            >
              <div>
                <div className="plan-row-title">{pickText(blk.title, lang)}</div>
                <div className="plan-row-sub">{pickText(blk.reason, lang)}</div>
              </div>
              <span className="plan-row-meta">
                {blk.minutes}m · {blk.status === 'done' ? t.done : blk.kind}
              </span>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 10 }}>
          <button
            type="button"
            className="text-link"
            onClick={() => setShowReflection((r) => !r)}
            aria-expanded={showReflection}
          >
            {t.eveningReflectionTitle}
          </button>
          {showReflection && (
            <form onSubmit={saveReflection} className="card-box" style={{ marginTop: 8, marginBottom: 0 }}>
              <div className="field">
                <label htmlFor="refl-well">{t.wentWellPlaceholder}</label>
                <input
                  id="refl-well"
                  className="input"
                  value={wentWell}
                  onChange={(e) => setWentWell(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="refl-next">{t.reviseTomorrowPlaceholder}</label>
                <input
                  id="refl-next"
                  className="input"
                  value={reviseTomorrow}
                  onChange={(e) => setReviseTomorrow(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button type="submit" className="btn-ghost">
                  {t.saveReflection}
                </button>
                {reflectionNotice && (
                  <span className="mono" style={{ fontSize: 11, color: 'var(--green)' }}>
                    {t.reflectionSaved}
                  </span>
                )}
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Ruled 3-Cell Metrics Strip */}
      <section className="metrics-strip" aria-label="Preparation summary">
        <button type="button" className="metric-cell" onClick={() => onNavigate('syllabus')}>
          <span className="metric-label">{t.syllabusLabel}</span>
          <span className="metric-val">{syllabusCoveragePct}%</span>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${syllabusCoveragePct}%` }} />
          </div>
        </button>

        <button type="button" className="metric-cell" onClick={() => onNavigate('cards')}>
          <span className="metric-label">{t.fsrsDueLabel}</span>
          <span className="metric-val">{dueCardsCount}</span>
          <span className="metric-sub">
            {memoryHealthPct}% {t.memHealthSuffix}
          </span>
        </button>

        <button type="button" className="metric-cell" onClick={() => onNavigate('mocks')}>
          <span className="metric-label">{t.mockBandLabel}</span>
          <span className="metric-val ready">{pickText(readinessLabel, lang)}</span>
          <span className="metric-sub">{t.noRankGuess}</span>
        </button>
      </section>

      {/* Weak & Fading Topics with Evidence */}
      <section className="band" style={{ borderBottom: 'none' }}>
        <div className="band-header">
          <h2 className="band-sub-title">{t.weakAndFading}</h2>
          <button
            className="text-link"
            type="button"
            onClick={() => onNavigate('more', 'analytics')}
          >
            {t.analytics}
          </button>
        </div>
        <div className="weak-list">
          {weakItems.map((item) => (
            <div key={item.topicId} className="weak-row">
              <div className="weak-info">
                <span className="weak-name">{item.name}</span>
                <span className="weak-evidence">{item.evidence}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className={item.badgeTone === 'warn' ? 'badge-warn' : 'badge-amber'}>
                  {item.badgeText}
                </span>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ minHeight: 30, padding: '0 8px', fontSize: 10 }}
                  onClick={() => {
                    onAddWeakToPlan(item.topicId);
                    setAddedWeakIds((m) => ({ ...m, [item.topicId]: true }));
                  }}
                >
                  {addedWeakIds[item.topicId] ? t.addedToPlan : t.addTargetedRevision}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
