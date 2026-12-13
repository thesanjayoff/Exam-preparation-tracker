import React, { useMemo, useState } from 'react';
import { APP_CONFIG, type AppLanguage } from '../config/app';
import { getTranslator, pickText } from '../i18n';
import {
  exportFlashcardsToApkg,
  exportFlashcardsToCsv,
  importFlashcardsFromApkg,
  importFlashcardsFromCsv,
} from '../lib/anki';
import {
  applyFsrsReview,
  createNewFlashcard,
  forecastDueCounts,
  getCardRetrievability,
  optimizeFsrsParameters,
  previewRatings,
  renderClozePrompt,
} from '../lib/fsrsEngine';
import { speakText } from '../lib/tamil';
import type {
  Flashcard,
  FsrsRating,
  ReviewLogRecord,
  SyllabusNode,
} from '../types/domain';

interface FlashcardsViewProps {
  lang: AppLanguage;
  examId: string;
  topics: SyllabusNode[];
  flashcards: Flashcard[];
  reviewLogs: ReviewLogRecord[];
  desiredRetention: number;
  fsrsWeights?: number[];
  onReviewCard: (updated: Flashcard, log: ReviewLogRecord) => void;
  onAddCards: (cards: Flashcard[]) => void;
  onUpdateFsrsSettings: (desiredRetention: number, weights?: number[]) => void;
}

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  lang,
  examId,
  topics,
  flashcards,
  reviewLogs,
  desiredRetention,
  fsrsWeights,
  onReviewCard,
  onAddCards,
  onUpdateFsrsSettings,
}) => {
  const t = getTranslator(lang);
  const [reviewing, setReviewing] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [topicId, setTopicId] = useState(topics[0]?.id ?? 'general');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const now = new Date();
  const dueCards = useMemo(
    () => flashcards.filter((c) => new Date(c.due).getTime() <= now.getTime()),
    [flashcards, now]
  );

  const avgRetention = useMemo(() => {
    if (flashcards.length === 0) return 100;
    const sum = flashcards.reduce((acc, c) => acc + getCardRetrievability(c, now), 0);
    return Math.round((sum / flashcards.length) * 100);
  }, [flashcards, now]);

  const forecast = useMemo(() => forecastDueCounts(flashcards, 7, now), [flashcards, now]);

  const activeCard = dueCards[0];
  const previews = useMemo(() => {
    if (!activeCard) return null;
    return previewRatings(activeCard, now, desiredRetention, fsrsWeights);
  }, [activeCard, desiredRetention, fsrsWeights]);

  const handleRate = (rating: FsrsRating) => {
    if (!activeCard) return;
    const { updatedCard, log } = applyFsrsReview(
      activeCard,
      rating,
      new Date(),
      desiredRetention,
      fsrsWeights
    );
    onReviewCard(updatedCard, log);
    setRevealed(false);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim()) return;
    const card = createNewFlashcard({
      id: `fc-${Date.now()}`,
      examId,
      topicId,
      front: front.trim(),
      back: back.trim(),
    });
    onAddCards([card]);
    setFront('');
    setBack('');
    setShowCreate(false);
  };

  const handleImportFile = async (file: File) => {
    try {
      if (file.name.toLowerCase().endsWith('.apkg')) {
        const buf = new Uint8Array(await file.arrayBuffer());
        const cards = await importFlashcardsFromApkg(buf, examId, topicId);
        onAddCards(cards);
        setStatusMsg(`Imported ${cards.length} cards from .apkg`);
      } else {
        const text = await file.text();
        const cards = importFlashcardsFromCsv(text, examId, topicId);
        onAddCards(cards);
        setStatusMsg(`Imported ${cards.length} cards from CSV`);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Import failed');
    }
  };

  const downloadBlob = (data: BlobPart, filename: string, mime: string) => {
    const blob = new Blob([data], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportApkg = async () => {
    const bytes = await exportFlashcardsToApkg(flashcards, 'Thervu Export');
    downloadBlob(new Uint8Array(bytes), 'thervu-flashcards.apkg', 'application/octet-stream');
  };

  const handleExportCsv = () => {
    const csv = exportFlashcardsToCsv(flashcards);
    downloadBlob(csv, 'thervu-flashcards.csv', 'text/csv;charset=utf-8');
  };

  const handleOptimize = () => {
    const res = optimizeFsrsParameters(reviewLogs, fsrsWeights);
    if (res.optimized) {
      onUpdateFsrsSettings(desiredRetention, res.weights);
      setStatusMsg(
        `Optimized! Log-loss: ${res.baselineLogLoss.toFixed(4)} → ${res.optimizedLogLoss.toFixed(4)}`
      );
    } else {
      setStatusMsg(res.reason ?? t.minReviewsNote);
    }
  };

  return (
    <div id="view-cards">
      <section className="band">
        <div className="band-header">
          <h1 className="band-title">{t.flashcardsTitle}</h1>
          <span className="mono" style={{ fontSize: 12, color: 'var(--green)' }}>
            {avgRetention}% {t.memHealthSuffix}
          </span>
        </div>

        {activeCard && reviewing ? (
          <div className="session-card" style={{ marginBottom: 12 }}>
            <div className="session-tag">
              {dueCards.length} DUE · FSRS-6 {activeCard.aiGenerated ? '· AI-GENERATED' : ''}
            </div>
            <div className="session-topic" style={{ marginBottom: 10 }}>
              {activeCard.isCloze
                ? renderClozePrompt(activeCard.front, revealed)
                : activeCard.front}
            </div>
            {revealed && (
              <div className="card-box" style={{ marginBottom: 12 }}>
                <div>{activeCard.back}</div>
                {activeCard.formula && (
                  <div className="mono" style={{ marginTop: 6, fontSize: 12 }}>
                    {activeCard.formula}
                  </div>
                )}
              </div>
            )}

            <div className="chip-row" style={{ marginBottom: 10 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() =>
                  speakText(revealed ? `${activeCard.front}. ${activeCard.back}` : activeCard.front, {
                    provider: 'offline-speech',
                    lang: /[\u0B80-\u0BFF]/.test(activeCard.front) ? 'ta' : lang,
                  })
                }
              >
                {t.readAloud}
              </button>
              <button type="button" className="btn-ghost" onClick={() => setReviewing(false)}>
                {t.close}
              </button>
            </div>

            {!revealed ? (
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%' }}
                onClick={() => setRevealed(true)}
              >
                {t.showAnswer}
              </button>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                {([1, 2, 3, 4] as const).map((r) => {
                  const days = previews?.[r]?.card.scheduled_days ?? 0;
                  const label =
                    r === 1
                      ? t.ratings.again
                      : r === 2
                        ? t.ratings.hard
                        : r === 3
                          ? t.ratings.good
                          : t.ratings.easy;
                  return (
                    <button
                      key={r}
                      type="button"
                      className={r === 3 ? 'btn-primary' : 'btn-ghost'}
                      style={{ flexDirection: 'column', minHeight: 48, padding: '4px 2px' }}
                      onClick={() => handleRate(r)}
                    >
                      <span>{label}</span>
                      <span className="mono" style={{ fontSize: 10, opacity: 0.85 }}>
                        {days === 0 ? '<1d' : `${days}d`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="session-card" style={{ marginBottom: 12 }}>
            <div className="session-tag">
              {dueCards.length} {t.dueToday}
            </div>
            <div className="session-topic" style={{ marginBottom: 12 }}>
              {activeCard
                ? activeCard.front
                : lang === 'ta'
                  ? 'இன்றைய அட்டைகள் அனைத்தும் முடிந்தன!'
                  : 'All due flashcards reviewed for today!'}
            </div>
            {activeCard && (
              <button
                className="btn-primary"
                type="button"
                style={{ width: '100%' }}
                onClick={() => {
                  setReviewing(true);
                  setRevealed(false);
                }}
              >
                {t.startReview} ({dueCards.length})
              </button>
            )}
          </div>
        )}

        <div className="chip-row">
          <button type="button" className="btn-ghost" onClick={() => setShowCreate((s) => !s)}>
            + {t.createCard}
          </button>
          <label className="btn-ghost" style={{ cursor: 'pointer' }}>
            {t.importAnki}
            <input
              type="file"
              accept=".apkg,.csv,text/csv"
              className="visually-hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportFile(f);
              }}
            />
          </label>
          <button type="button" className="btn-ghost" onClick={() => void handleExportApkg()}>
            Export .apkg
          </button>
          <button type="button" className="btn-ghost" onClick={handleExportCsv}>
            Export CSV
          </button>
          <button type="button" className="btn-ghost" onClick={handleOptimize}>
            {t.optimizeFsrs}
          </button>
        </div>

        {statusMsg && (
          <div className="guardrail" role="status" style={{ marginBottom: 10 }}>
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="card-box" style={{ marginBottom: 0 }}>
          <div className="field" style={{ marginBottom: 8 }}>
            <label htmlFor="retention-range">
              Desired Retention: {Math.round(desiredRetention * 100)}% (Reviews logged: {reviewLogs.length}/
              {APP_CONFIG.fsrsMinReviewsForOptimization} for optimizer)
            </label>
            <input
              id="retention-range"
              type="range"
              min={80}
              max={97}
              value={Math.round(desiredRetention * 100)}
              onChange={(e) =>
                onUpdateFsrsSettings(Number(e.target.value) / 100, fsrsWeights)
              }
            />
          </div>
          <div className="mono" style={{ fontSize: 10.5, color: 'var(--muted)' }}>
            7-day due forecast: {forecast.map((n, i) => `D+${i}:${n}`).join(' · ')}
          </div>
        </div>
      </section>

      {showCreate && (
        <section className="band">
          <form onSubmit={handleCreate}>
            <div className="field">
              <label htmlFor="fc-topic">Topic</label>
              <select
                id="fc-topic"
                className="select"
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
              >
                {topics.map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {pickText(tp.title, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="fc-front">Front (supports Tamil &amp; {'{{c1::cloze}}'})</label>
              <textarea
                id="fc-front"
                className="textarea"
                required
                value={front}
                onChange={(e) => setFront(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="fc-back">Back / Answer</label>
              <textarea
                id="fc-back"
                className="textarea"
                value={back}
                onChange={(e) => setBack(e.target.value)}
              />
            </div>
            <div className="session-actions">
              <button type="submit" className="btn-primary">
                {t.save}
              </button>
              <button type="button" className="btn-ghost" onClick={() => setShowCreate(false)}>
                {t.cancel}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="subview-list">
        {flashcards.slice(0, 15).map((fc) => (
          <div key={fc.id} className="subview-row">
            <div className="subview-row-left">
              <span className="subview-row-title">{fc.front}</span>
              <span className="subview-row-sub">
                R={Math.round(getCardRetrievability(fc, now) * 100)}% · S={fc.stability.toFixed(1)}d ·{' '}
                {fc.aiGenerated ? 'AI-draft' : 'User card'}
              </span>
            </div>
            <span className="badge-neutral">
              {new Date(fc.due).getTime() <= now.getTime() ? 'Due' : `${fc.scheduled_days}d`}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
