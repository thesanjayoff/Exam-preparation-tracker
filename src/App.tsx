import React, { useEffect, useMemo, useState } from 'react';
import { APP_CONFIG, type AppLanguage, type AppTab } from './config/app';
import { OFFICIAL_EXAMS, OFFICIAL_SYLLABI } from './data/officialExams';
import { createDemoDataset } from './data/demoData';
import { getTranslator, pickText } from './i18n';
import {
  deleteAllLocalData,
  getOrCreateDevicePassphrase,
  hasLockedVault,
  loadEncryptedVault,
  saveEncryptedVault,
  type AppVaultState,
} from './lib/cryptoStorage';
import { computeExamAnalytics, buildPracticeQuiz } from './lib/analytics';
import { createNewFlashcard, getCardRetrievability } from './lib/fsrsEngine';
import { assessTopicMemoryHealth, computeTopicNextIntervalDays } from './lib/revisionScheduler';
import { getAvailableMinutesForDate } from './lib/planner';
import { getDefaultAiConfig, type AiConfig } from './lib/aiAssistant';
import { parseSyllabusJsonSafely } from './lib/syllabusImport';
import type {
  CurrentAffairEntry,
  Flashcard,
  KeyDateRecord,
  MockTest,
  PlannedBlock,
  ReviewLogRecord,
  StudyNote,
  StudySession,
  SyllabusNode,
  SyllabusVersion,
  TopicProgress,
} from './types/domain';
import {
  BrandMark,
  CheckIcon,
  ExternalLinkIcon,
  NavBookIcon,
  NavCalendarIcon,
  NavCardIcon,
  NavMoreIcon,
  NavTargetIcon,
} from './components/Icons';
import { TodayView } from './components/TodayView';
import { SyllabusView } from './components/SyllabusView';
import { FlashcardsView } from './components/FlashcardsView';
import { MocksView } from './components/MocksView';
import { TestReviewModal } from './components/TestReviewModal';
import { AnalyticsView } from './components/AnalyticsView';
import { MemoryHealthView } from './components/MemoryHealthView';
import { PlannerView } from './components/PlannerView';
import { WellbeingPanel } from './components/WellbeingPanel';
import { SyllabusImportModal } from './components/SyllabusImportModal';
import { CurrentAffairsView } from './components/CurrentAffairsView';
import { PastPapersView } from './components/PastPapersView';
import { NotesView } from './components/NotesView';
import { CalendarPanel } from './components/CalendarPanel';
import { PrivacyBackupPanel } from './components/PrivacyBackupPanel';
import { AiAssistantPanel } from './components/AiAssistantPanel';
import { AccountabilityPanel } from './components/AccountabilityPanel';

function buildInitialVault(): AppVaultState {
  const demo = createDemoDataset();
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    activeExamId: demo.activeExamId,
    customSyllabi: {},
    customKeyDates: [],
    progressMap: demo.progressMap,
    sessions: demo.sessions,
    flashcards: demo.flashcards,
    reviewLogs: demo.reviewLogs,
    mocks: demo.mocks,
    currentAffairs: demo.currentAffairs,
    pastPaperTags: demo.pastPaperTags,
    notes: demo.notes,
    plannerConfig: demo.plannerConfig,
    plannedBlocks: demo.plannedBlocks,
    wellbeing: demo.wellbeing,
    trash: [],
    editHistory: [],
  };
}

type MoreSubScreen =
  | 'menu'
  | 'planner'
  | 'memory'
  | 'analytics'
  | 'ca'
  | 'pyq'
  | 'notes'
  | 'calendar'
  | 'wellbeing'
  | 'privacy'
  | 'ai'
  | 'sharing';

export function App() {
  const [lang, setLang] = useState<AppLanguage>(() => {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem('thervu_lang');
      if (saved === 'ta' || saved === 'en') return saved;
    }
    return APP_CONFIG.defaultLanguage;
  });
  const [tab, setTab] = useState<AppTab>('today');
  const [moreSub, setMoreSub] = useState<MoreSubScreen>('menu');
  const [vault, setVault] = useState<AppVaultState>(() => buildInitialVault());
  const [passphrase, setPassphrase] = useState<string>(() => getOrCreateDevicePassphrase());
  const [locked, setLocked] = useState(false);
  const [pinAttempt, setPinAttempt] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [reviewMockId, setReviewMockId] = useState<string | null>(null);
  const [showPdfImport, setShowPdfImport] = useState(false);
  const [practiceMode, setPracticeMode] = useState<{ mode: 'topic' | 'redo_wrong'; topicId?: string } | null>(null);
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => getDefaultAiConfig());
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : true
  );
  const [overrideTodayHours, setOverrideTodayHours] = useState<number | null>(null);

  const t = getTranslator(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `${APP_CONFIG.name[lang]} (${APP_CONFIG.name[lang === 'en' ? 'ta' : 'en']}) — ${t.todayPlan}`;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('thervu_lang', lang);
    }
  }, [lang, t.todayPlan]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const needsPin = await hasLockedVault();
        if (needsPin && mounted) {
          setLocked(true);
          return;
        }
        const loaded = await loadEncryptedVault(passphrase);
        if (loaded && mounted) {
          setVault(loaded);
        } else if (mounted) {
          await saveEncryptedVault(vault, passphrase);
        }
      } catch {
        // Keep demo vault in memory if storage unavailable
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const persistVault = (next: AppVaultState) => {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setVault(stamped);
    void saveEncryptedVault(stamped, passphrase);
  };

  const activeExam = useMemo(
    () => OFFICIAL_EXAMS.find((e) => e.id === vault.activeExamId) ?? OFFICIAL_EXAMS[0],
    [vault.activeExamId]
  );

  const activeSyllabus: SyllabusVersion = useMemo(
    () => vault.customSyllabi[activeExam.id] ?? OFFICIAL_SYLLABI[activeExam.id] ?? OFFICIAL_SYLLABI['tnpsc-group-4'],
    [vault.customSyllabi, activeExam.id]
  );

  const leafTopics = useMemo(() => {
    const parentIds = new Set(activeSyllabus.nodes.map((n) => n.parentId).filter(Boolean));
    return activeSyllabus.nodes.filter((n) => !parentIds.has(n.id));
  }, [activeSyllabus.nodes]);

  const syllabusCoveragePct = useMemo(() => {
    if (leafTopics.length === 0) return 0;
    const done = leafTopics.filter((n) => {
      const st = vault.progressMap[n.id]?.status;
      return st === 'studied_once' || st === 'revised' || st === 'mastered';
    }).length;
    return Math.round((done / leafTopics.length) * 100);
  }, [leafTopics, vault.progressMap]);

  const now = new Date();
  const dueCardsCount = useMemo(
    () => vault.flashcards.filter((c) => new Date(c.due).getTime() <= now.getTime()).length,
    [vault.flashcards]
  );

  const memoryHealthPct = useMemo(() => {
    if (vault.flashcards.length === 0) return 100;
    const sum = vault.flashcards.reduce((s, c) => s + getCardRetrievability(c, now), 0);
    return Math.round((sum / vault.flashcards.length) * 100);
  }, [vault.flashcards]);

  const analyticsSummary = useMemo(
    () =>
      computeExamAnalytics({
        exam: activeExam,
        mocks: vault.mocks.filter((m) => m.examId === activeExam.id),
        topics: activeSyllabus.nodes,
        progressMap: vault.progressMap,
      }),
    [activeExam, vault.mocks, activeSyllabus.nodes, vault.progressMap]
  );

  const revisionSummary = useMemo(
    () =>
      assessTopicMemoryHealth({
        nodes: activeSyllabus.nodes,
        progressMap: vault.progressMap,
        flashcards: vault.flashcards,
        mocks: vault.mocks,
        examDateIso: vault.plannerConfig.targetDate,
        remainingStudyHours: 140,
      }),
    [activeSyllabus.nodes, vault.progressMap, vault.flashcards, vault.mocks, vault.plannerConfig.targetDate]
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const scheduledTodayHours = Number(
    (getAvailableMinutesForDate(todayIso, vault.plannerConfig) / 60).toFixed(1)
  );
  const dailyAvailableHours = overrideTodayHours ?? scheduledTodayHours;
  const isRestDay = dailyAvailableHours === 0;

  const daysUntilTarget = Math.max(
    0,
    Math.ceil((new Date(vault.plannerConfig.targetDate).getTime() - Date.now()) / 86400000)
  );

  const todayBlocks = useMemo(() => {
    const todays = vault.plannedBlocks.filter((b) => b.date === todayIso);
    return todays.length > 0 ? todays : vault.plannedBlocks.slice(0, 4);
  }, [vault.plannedBlocks, todayIso]);

  const weakDashboardItems = useMemo(() => {
    return analyticsSummary.weakTopics.slice(0, 3).map((w) => ({
      topicId: w.topicId,
      name: pickText(w.title, lang),
      evidence: pickText(w.evidence, lang),
      badgeText: `${w.accuracyPct}% acc`,
      badgeTone: (w.accuracyPct < 50 ? 'warn' : 'amber') as 'warn' | 'amber',
    }));
  }, [analyticsSummary.weakTopics, lang]);

  const handleLogSession = (sess: Omit<StudySession, 'id'>, blockId?: string) => {
    const newSess: StudySession = {
      ...sess,
      id: `sess-${Date.now()}`,
      examId: activeExam.id,
    };
    const nextBlocks = blockId
      ? vault.plannedBlocks.map((b) =>
          b.id === blockId
            ? {
                ...b,
                status:
                  sess.outcome === 'done'
                    ? ('done' as const)
                    : sess.outcome === 'partial'
                      ? ('partial' as const)
                      : ('skipped' as const),
              }
            : b
        )
      : vault.plannedBlocks;

    const existingProg = vault.progressMap[sess.topicId];
    const nextProgress = existingProg
      ? {
          ...vault.progressMap,
          [sess.topicId]: {
            ...existingProg,
            actualHours: Number((existingProg.actualHours + sess.actualMinutes / 60).toFixed(2)),
            lastStudiedAt: sess.date,
          },
        }
      : vault.progressMap;

    persistVault({
      ...vault,
      sessions: [...vault.sessions, newSess],
      plannedBlocks: nextBlocks,
      progressMap: nextProgress,
    });
  };

  const handleAddWeakToPlan = (topicId: string) => {
    const node = activeSyllabus.nodes.find((n) => n.id === topicId);
    if (!node) return;
    const block: PlannedBlock = {
      id: `blk-weak-${Date.now()}`,
      date: todayIso,
      topicId,
      title: node.title,
      kind: 'revision',
      minutes: 30,
      reason: {
        en: 'Added from weak/fading topic detection',
        ta: 'கவனம் தேவைப்படும் தலைப்பிலிருந்து சேர்க்கப்பட்டது',
      },
      status: 'planned',
    };
    persistVault({
      ...vault,
      plannedBlocks: [block, ...vault.plannedBlocks],
    });
  };

  const handleUpdateProgress = (topicId: string, patch: Partial<TopicProgress>) => {
    const node = activeSyllabus.nodes.find((n) => n.id === topicId);
    const curr: TopicProgress = vault.progressMap[topicId] ?? {
      topicId,
      status: 'not_started',
      confidence: 2,
      estimatedHours: node?.estimatedHours ?? 4,
      actualHours: 0,
      revisionIntervalDays: 3,
      difficulty: 'medium',
      importance: 3,
      resources: [],
    };
    const merged: TopicProgress = {
      ...curr,
      ...patch,
      revisionIntervalDays: computeTopicNextIntervalDays(
        patch.confidence ?? curr.confidence,
        curr.revisionIntervalDays
      ),
    };
    persistVault({
      ...vault,
      progressMap: { ...vault.progressMap, [topicId]: merged },
    });
  };

  const handleNavigate = (nextTab: AppTab, sub?: string) => {
    setTab(nextTab);
    if (nextTab === 'more') {
      setMoreSub((sub as MoreSubScreen) ?? 'menu');
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  if (locked) {
    return (
      <div className="app-shell">
        <header className="topbar">
          <div className="brand">
            <BrandMark />
            <span className="brand-name">{APP_CONFIG.name[lang]}</span>
          </div>
        </header>
        <main className="main-view">
          <section className="band">
            <h1 className="band-title" style={{ marginBottom: 10 }}>
              Unlock Encrypted Vault
            </h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setUnlockError(null);
                try {
                  const loaded = await loadEncryptedVault(pinAttempt);
                  if (loaded) {
                    setPassphrase(pinAttempt);
                    setVault(loaded);
                    setLocked(false);
                  }
                } catch {
                  setUnlockError('Incorrect PIN or passphrase.');
                }
              }}
            >
              <div className="field">
                <label htmlFor="unlock-pin">Enter your local encryption PIN</label>
                <input
                  id="unlock-pin"
                  type="password"
                  autoComplete="current-password"
                  className="input"
                  value={pinAttempt}
                  onChange={(e) => setPinAttempt(e.target.value)}
                />
              </div>
              {unlockError && (
                <div className="guardrail warn-notice" role="alert">
                  <span>{unlockError}</span>
                </div>
              )}
              <button type="submit" className="btn-primary" style={{ width: '100%' }}>
                Unlock
              </button>
            </form>
          </section>
        </main>
      </div>
    );
  }

  const practiceQuestions = practiceMode
    ? buildPracticeQuiz({
        mode: practiceMode.mode,
        topicId: practiceMode.topicId,
        flashcards: vault.flashcards,
        mocks: vault.mocks,
      })
    : [];

  const reviewMock = vault.mocks.find((m) => m.id === reviewMockId) ?? null;

  const hoursLast7Days =
    vault.sessions
      .filter((s) => Date.now() - new Date(s.date).getTime() <= 7 * 86400000)
      .reduce((sum, s) => sum + s.actualMinutes, 0) / 60;

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link visually-hidden">
        {t.skipToMain}
      </a>

      {/* Top App Bar */}
      <header className="topbar">
        <div className="brand">
          <BrandMark />
          <span className="brand-name">{APP_CONFIG.name[lang]}</span>
          <span className="offline-pill">
            <span className={`offline-dot ${isOffline ? '' : ''}`} aria-hidden="true" />
            <span>{isOffline ? t.offline : t.online}</span>
          </span>
        </div>

        <div className="lang-toggle" role="group" aria-label="Language switch">
          <button
            className={`lang-btn ${lang === 'ta' ? 'active' : ''}`}
            type="button"
            onClick={() => setLang('ta')}
          >
            தமிழ்
          </button>
          <button
            className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
            type="button"
            onClick={() => setLang('en')}
          >
            EN
          </button>
        </div>
      </header>

      {/* Exam Countdown + Official Source Verification Strip */}
      <section className="countdown-band" aria-label="Exam countdown and source verification">
        <div className="exam-meta">
          <div className="exam-title-row">
            <label htmlFor="exam-switcher" className="visually-hidden">
              {t.switchExam}
            </label>
            <select
              id="exam-switcher"
              className="exam-select-btn"
              value={activeExam.id}
              onChange={(e) => {
                persistVault({
                  ...vault,
                  activeExamId: e.target.value,
                  plannerConfig: { ...vault.plannerConfig, examId: e.target.value },
                });
              }}
            >
              {OFFICIAL_EXAMS.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {pickText(ex.shortName, lang)} · {ex.cycle}
                </option>
              ))}
            </select>

            <span
              className={`verified-badge ${
                activeExam.source.verificationStatus === 'unverified' ? 'unverified' : ''
              }`}
            >
              <CheckIcon size={11} />
              <span>
                {activeExam.source.verificationStatus === 'official_verified'
                  ? t.officialSource
                  : activeExam.source.verificationStatus === 'user_confirmed'
                    ? t.userConfirmed
                    : t.unverifiedSource}
              </span>
            </span>
          </div>

          <a
            className="official-link"
            href={activeExam.officialNotificationPortalUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>{t.checkOfficial}</span>
            <ExternalLinkIcon size={11} />
          </a>
          <span className="source-date">
            {t.retrievedOn}: {activeExam.source.retrievalDate} · {activeExam.conductingBody}
          </span>
        </div>

        <div className="countdown-box">
          <div className="countdown-num">{daysUntilTarget}</div>
          <div className="countdown-label">{t.daysLabel}</div>
        </div>
      </section>

      {/* Main Content Area */}
      <main id="main-content" className="main-view" tabIndex={-1}>
        {tab === 'today' && (
          <TodayView
            lang={lang}
            blocks={todayBlocks}
            dailyAvailableHours={dailyAvailableHours}
            dailyHardCapHours={vault.plannerConfig.dailyHardCapHours}
            isRestDay={isRestDay}
            syllabusCoveragePct={syllabusCoveragePct}
            dueCardsCount={dueCardsCount}
            memoryHealthPct={memoryHealthPct}
            readinessLabel={analyticsSummary.readinessBand.bandLabel}
            weakItems={weakDashboardItems}
            onLogSession={handleLogSession}
            onCycleHours={() => {
              const opts = [1.5, 2.5, 4.0, 0];
              const idx = opts.indexOf(dailyAvailableHours);
              setOverrideTodayHours(opts[(idx + 1) % opts.length]);
            }}
            onNavigate={handleNavigate}
            onAddWeakToPlan={handleAddWeakToPlan}
            defaultFocusMinutes={vault.plannerConfig.maxContinuousMinutes}
            breakMinutes={vault.plannerConfig.breakMinutes}
          />
        )}

        {tab === 'syllabus' && (
          <SyllabusView
            lang={lang}
            exam={activeExam}
            syllabus={activeSyllabus}
            previousSyllabus={OFFICIAL_SYLLABI[activeExam.id]}
            progressMap={vault.progressMap}
            onUpdateProgress={handleUpdateProgress}
            onAddManualTopic={(node: SyllabusNode) => {
              const updatedSyl: SyllabusVersion = {
                ...activeSyllabus,
                nodes: [...activeSyllabus.nodes, node],
              };
              persistVault({
                ...vault,
                customSyllabi: { ...vault.customSyllabi, [activeExam.id]: updatedSyl },
              });
            }}
            onExportSyllabusJson={() => {
              const blob = new Blob([JSON.stringify(activeSyllabus, null, 2)], {
                type: 'application/json',
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${activeExam.id}-syllabus.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            onImportSyllabusJson={async (file) => {
              const parsed = parseSyllabusJsonSafely(await file.text());
              persistVault({
                ...vault,
                customSyllabi: { ...vault.customSyllabi, [activeExam.id]: parsed },
              });
            }}
            onOpenPdfImport={() => setShowPdfImport(true)}
          />
        )}

        {tab === 'cards' && (
          <FlashcardsView
            lang={lang}
            examId={activeExam.id}
            topics={leafTopics}
            flashcards={vault.flashcards}
            reviewLogs={vault.reviewLogs}
            desiredRetention={vault.plannerConfig.desiredRetention}
            fsrsWeights={vault.plannerConfig.fsrsWeights}
            onReviewCard={(updated: Flashcard, log: ReviewLogRecord) => {
              persistVault({
                ...vault,
                flashcards: vault.flashcards.map((c) => (c.id === updated.id ? updated : c)),
                reviewLogs: [...vault.reviewLogs, log],
              });
            }}
            onAddCards={(cards) => {
              persistVault({
                ...vault,
                flashcards: [...cards, ...vault.flashcards],
              });
            }}
            onUpdateFsrsSettings={(desiredRetention, weights) => {
              persistVault({
                ...vault,
                plannerConfig: {
                  ...vault.plannerConfig,
                  desiredRetention,
                  fsrsWeights: weights,
                },
              });
            }}
          />
        )}

        {tab === 'mocks' && (
          <MocksView
            lang={lang}
            exam={activeExam}
            mocks={vault.mocks}
            topics={leafTopics}
            onAddMock={(m) => persistVault({ ...vault, mocks: [m, ...vault.mocks] })}
            onUpdateMock={(m) =>
              persistVault({
                ...vault,
                mocks: vault.mocks.map((x) => (x.id === m.id ? m : x)),
              })
            }
            onOpenReview={(id) => setReviewMockId(id)}
            readinessLabel={analyticsSummary.readinessBand.bandLabel}
          />
        )}

        {tab === 'more' && (
          <div id="view-more">
            {moreSub === 'menu' ? (
              <>
                <section className="band" style={{ paddingBottom: 12 }}>
                  <h1 className="band-title">{t.moreTitle}</h1>
                </section>
                <div className="more-grid">
                  {(
                    [
                      ['planner', t.plannerTitle, t.plannerSub],
                      ['memory', t.memoryHealth, t.revisionBudget],
                      ['analytics', t.analytics, t.weakAndFading],
                      ['ca', t.currentAffairsTitle, t.currentAffairsSub],
                      ['pyq', t.pastPapersTitle, t.pastPapersSub],
                      ['notes', t.notesTitle, t.notesSub],
                      ['calendar', t.calendarTitle, t.calendarSub],
                      ['wellbeing', t.wellbeingTitle, t.wellbeingSub],
                      ['privacy', t.privacyTitle, t.privacySub],
                      ['ai', t.aiTitle, t.aiSub],
                      ['sharing', t.sharingTitle, t.sharingSub],
                    ] as Array<[MoreSubScreen, string, string]>
                  ).map(([key, title, sub]) => (
                    <button
                      key={key}
                      className="more-btn"
                      type="button"
                      onClick={() => setMoreSub(key)}
                    >
                      <div className="more-btn-left">
                        <div>
                          <div className="subview-row-title">{title}</div>
                          <div className="subview-row-sub">{sub}</div>
                        </div>
                      </div>
                      <span className="mono" style={{ color: 'var(--muted)' }}>
                        →
                      </span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div>
                <div className="band" style={{ padding: '10px 18px' }}>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setMoreSub('menu')}
                  >
                    ← {t.moreTitle}
                  </button>
                </div>

                {moreSub === 'planner' && (
                  <PlannerView
                    lang={lang}
                    config={vault.plannerConfig}
                    nodes={activeSyllabus.nodes}
                    progressMap={vault.progressMap}
                    sessions={vault.sessions}
                    onUpdateConfig={(plannerConfig) => persistVault({ ...vault, plannerConfig })}
                    onApplyPlanBlocks={(blocks) => {
                      persistVault({ ...vault, plannedBlocks: blocks });
                      setTab('today');
                    }}
                  />
                )}

                {moreSub === 'memory' && (
                  <MemoryHealthView
                    lang={lang}
                    summary={revisionSummary}
                    onOverrideDate={(tid, dt) =>
                      handleUpdateProgress(tid, { revisionOverrideAt: dt })
                    }
                    onAddRevisionToToday={handleAddWeakToPlan}
                  />
                )}

                {moreSub === 'analytics' && (
                  <AnalyticsView
                    lang={lang}
                    summary={analyticsSummary}
                    onAddWeakToPlan={handleAddWeakToPlan}
                    onStartPractice={(mode, topicId) => setPracticeMode({ mode, topicId })}
                    practiceQuestions={practiceQuestions}
                    onClosePractice={() => setPracticeMode(null)}
                  />
                )}

                {moreSub === 'ca' && (
                  <CurrentAffairsView
                    lang={lang}
                    entries={vault.currentAffairs}
                    topics={leafTopics}
                    onAddEntry={(entry) =>
                      persistVault({
                        ...vault,
                        currentAffairs: [entry, ...vault.currentAffairs],
                      })
                    }
                    onCreateFlashcardFromCa={(entry: CurrentAffairEntry) => {
                      const card = createNewFlashcard({
                        id: `fc-ca-${Date.now()}`,
                        examId: activeExam.id,
                        topicId: entry.topicIds[0] ?? leafTopics[0]?.id ?? 'general',
                        front: `Current Affairs (${entry.date}): ${entry.tags.join(', ')}`,
                        back: `${entry.note} (${entry.link})`,
                        tags: entry.tags,
                      });
                      persistVault({
                        ...vault,
                        flashcards: [card, ...vault.flashcards],
                        currentAffairs: vault.currentAffairs.map((c) =>
                          c.id === entry.id ? { ...c, convertedToCardId: card.id } : c
                        ),
                      });
                    }}
                  />
                )}

                {moreSub === 'pyq' && (
                  <PastPapersView
                    lang={lang}
                    examId={activeExam.id}
                    tags={vault.pastPaperTags}
                    topics={leafTopics}
                    onAddTag={(tag) =>
                      persistVault({
                        ...vault,
                        pastPaperTags: [tag, ...vault.pastPaperTags],
                      })
                    }
                    onImportSharedTags={(tags) =>
                      persistVault({
                        ...vault,
                        pastPaperTags: [...tags, ...vault.pastPaperTags],
                      })
                    }
                  />
                )}

                {moreSub === 'notes' && (
                  <NotesView
                    lang={lang}
                    examId={activeExam.id}
                    notes={vault.notes}
                    topics={leafTopics}
                    onAddNote={(note) =>
                      persistVault({ ...vault, notes: [note, ...vault.notes] })
                    }
                    onAddNotesBulk={(notes) =>
                      persistVault({ ...vault, notes: [...notes, ...vault.notes] })
                    }
                    onCreateCardFromNote={(note: StudyNote) => {
                      const card = createNewFlashcard({
                        id: `fc-note-${Date.now()}`,
                        examId: activeExam.id,
                        topicId: note.topicId,
                        front: note.title,
                        back: note.markdown.slice(0, 240),
                        tags: note.tags,
                      });
                      persistVault({
                        ...vault,
                        flashcards: [card, ...vault.flashcards],
                      });
                    }}
                  />
                )}

                {moreSub === 'calendar' && (
                  <CalendarPanel
                    lang={lang}
                    exam={activeExam}
                    customDates={vault.customKeyDates}
                    plannedBlocks={vault.plannedBlocks}
                    onAddCustomDate={(kd: KeyDateRecord) =>
                      persistVault({
                        ...vault,
                        customKeyDates: [...vault.customKeyDates, kd],
                      })
                    }
                  />
                )}

                {moreSub === 'wellbeing' && (
                  <WellbeingPanel
                    lang={lang}
                    wellbeing={vault.wellbeing}
                    onUpdateWellbeing={(wellbeing) => persistVault({ ...vault, wellbeing })}
                  />
                )}

                {moreSub === 'privacy' && (
                  <PrivacyBackupPanel
                    lang={lang}
                    vault={vault}
                    onRestoreVault={(restored) => persistVault(restored)}
                    onSetAppPin={async (pin) => {
                      setPassphrase(pin);
                      await saveEncryptedVault(vault, pin);
                    }}
                    onDeleteAll={async () => {
                      await deleteAllLocalData();
                      const fresh = buildInitialVault();
                      setVault(fresh);
                    }}
                    onUndoTrash={(trashId) => {
                      persistVault({
                        ...vault,
                        trash: vault.trash.filter((x) => x.id !== trashId),
                      });
                    }}
                    onRecordBackup={() =>
                      persistVault({ ...vault, lastBackupAt: new Date().toISOString() })
                    }
                  />
                )}

                {moreSub === 'ai' && (
                  <AiAssistantPanel
                    lang={lang}
                    examId={activeExam.id}
                    config={aiConfig}
                    notes={vault.notes}
                    topics={leafTopics}
                    onUpdateConfig={setAiConfig}
                    onSaveAiFlashcard={(card) =>
                      persistVault({ ...vault, flashcards: [card, ...vault.flashcards] })
                    }
                  />
                )}

                {moreSub === 'sharing' && (
                  <AccountabilityPanel
                    lang={lang}
                    examTitle={pickText(activeExam.shortName, lang)}
                    coveragePct={syllabusCoveragePct}
                    hoursLast7Days={hoursLast7Days}
                    recentAverageScorePct={analyticsSummary.readinessBand.recentAvgPct}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      <TestReviewModal
        lang={lang}
        mock={reviewMock}
        topics={activeSyllabus.nodes}
        pastPaperTags={vault.pastPaperTags}
        onClose={() => setReviewMockId(null)}
        onUpdateMock={(updated: MockTest) =>
          persistVault({
            ...vault,
            mocks: vault.mocks.map((x) => (x.id === updated.id ? updated : x)),
          })
        }
        onCreateFlashcardFromMistake={(topicId, front, back) => {
          const card = createNewFlashcard({
            id: `fc-err-${Date.now()}`,
            examId: activeExam.id,
            topicId,
            front,
            back,
            tags: ['mistake-log'],
          });
          persistVault({ ...vault, flashcards: [card, ...vault.flashcards] });
        }}
        onAddRevisionFromMistake={handleAddWeakToPlan}
      />

      <SyllabusImportModal
        lang={lang}
        open={showPdfImport}
        examId={activeExam.id}
        onClose={() => setShowPdfImport(false)}
        onSaveSyllabus={(version) =>
          persistVault({
            ...vault,
            customSyllabi: { ...vault.customSyllabi, [activeExam.id]: version },
          })
        }
      />

      {/* Fast Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Main navigation">
        {(
          [
            ['today', t.navToday, <NavCalendarIcon key="i1" />],
            ['syllabus', t.navSyllabus, <NavBookIcon key="i2" />],
            ['cards', t.navCards, <NavCardIcon key="i3" />],
            ['mocks', t.navMocks, <NavTargetIcon key="i4" />],
            ['more', t.navMore, <NavMoreIcon key="i5" />],
          ] as Array<[AppTab, string, React.ReactNode]>
        ).map(([navKey, label, icon]) => (
          <button
            key={navKey}
            className={`nav-item ${tab === navKey ? 'active' : ''}`}
            type="button"
            aria-current={tab === navKey ? 'page' : undefined}
            onClick={() => handleNavigate(navKey)}
          >
            {icon}
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

export default App;
