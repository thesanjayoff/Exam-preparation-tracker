import React, { useEffect, useRef, useState } from 'react';
import type { AppLanguage } from '../config/app';
import { pickText } from '../i18n';
import {
  ERROR_REASON_LABELS,
  getTaggingCoverage,
  suggestTopicsForQuestion,
} from '../lib/questionTagging';
import type {
  ErrorLogEntry,
  ErrorReason,
  MockTest,
  PastPaperTag,
  SyllabusNode,
} from '../types/domain';

interface TestReviewModalProps {
  lang: AppLanguage;
  mock: MockTest | null;
  topics: SyllabusNode[];
  pastPaperTags: PastPaperTag[];
  onClose: () => void;
  onUpdateMock: (updated: MockTest) => void;
  onCreateFlashcardFromMistake: (topicId: string, front: string, back: string) => void;
  onAddRevisionFromMistake: (topicId: string) => void;
}

export const TestReviewModal: React.FC<TestReviewModalProps> = ({
  lang,
  mock,
  topics,
  pastPaperTags,
  onClose,
  onUpdateMock,
  onCreateFlashcardFromMistake,
  onAddRevisionFromMistake,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [hintInput, setHintInput] = useState('');
  const [selectedQ, setSelectedQ] = useState<number>(1);
  const [reason, setReason] = useState<ErrorReason>('concept_gap');
  const [note, setNote] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (mock && !dlg.open) {
      dlg.showModal();
      setSelectedQ(mock.attempts[0]?.questionNumber ?? 1);
    } else if (!mock && dlg.open) {
      dlg.close();
    }
  }, [mock]);

  if (!mock) return <dialog ref={dialogRef} aria-label="Mock review" />;

  const coverage = getTaggingCoverage(mock.attempts);
  const leafTopics = topics.filter(
    (n) => !topics.some((child) => child.parentId === n.id)
  );
  const currentAttempt = mock.attempts.find((a) => a.questionNumber === selectedQ);
  const suggestions = suggestTopicsForQuestion({
    hintText: hintInput,
    questionNumber: selectedQ,
    topics,
    historicalTags: pastPaperTags,
  });

  const assignTopic = (topicId: string) => {
    const updated: MockTest = {
      ...mock,
      attempts: mock.attempts.map((a) =>
        a.questionNumber === selectedQ ? { ...a, topicId } : a
      ),
    };
    onUpdateMock(updated);
  };

  const saveErrorEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    const entry: ErrorLogEntry = {
      id: `err-${Date.now()}`,
      mockTestId: mock.id,
      questionNumber: selectedQ,
      topicId: currentAttempt?.topicId,
      reason,
      correctionNote: note.trim(),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onUpdateMock({
      ...mock,
      errorLogs: [...mock.errorLogs, entry],
    });
    setNote('');
    setToast('Error logged');
    window.setTimeout(() => setToast(null), 2000);
  };

  const latestErrorForQ = mock.errorLogs
    .slice()
    .reverse()
    .find((e) => e.questionNumber === selectedQ);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="mock-review-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-header">
        <h1 id="mock-review-title" className="dialog-title">
          {mock.title}
        </h1>
        <button type="button" className="btn-ghost" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="guardrail" role="note">
        <span>
          Tagging coverage: {coverage.tagged}/{coverage.total} ({coverage.percent}%)
          {coverage.percent < 100 ? ' · Partial tagging indicator' : ''}
        </span>
      </div>

      <div className="field">
        <label htmlFor="review-q-select">Select Question</label>
        <select
          id="review-q-select"
          className="select"
          value={selectedQ}
          onChange={(e) => setSelectedQ(Number(e.target.value))}
        >
          {mock.attempts.map((a) => {
            const key =
              mock.keyStatus === 'final'
                ? (a.finalKeyAnswer ?? a.tentativeKeyAnswer)
                : a.tentativeKeyAnswer;
            const status =
              a.userAnswer === null ? 'Skip' : a.userAnswer === key ? 'OK' : 'Wrong';
            return (
              <option key={a.questionNumber} value={a.questionNumber}>
                Q{a.questionNumber} ({status}) {a.topicId ? '· Tagged' : '· Untagged'}
              </option>
            );
          })}
        </select>
      </div>

      <div className="field">
        <label htmlFor="tag-hint">Quick Topic Keyword / Suggestion</label>
        <input
          id="tag-hint"
          className="input"
          value={hintInput}
          onChange={(e) => setHintInput(e.target.value)}
          placeholder="Type keyword (e.g. polity, sangam, ohm)..."
        />
      </div>

      {suggestions.length > 0 && (
        <div className="chip-row">
          {suggestions.map((s) => (
            <button
              key={s.topicId}
              type="button"
              className={`btn-ghost ${currentAttempt?.topicId === s.topicId ? 'active-chip' : ''}`}
              style={{ minHeight: 32, fontSize: 10.5 }}
              onClick={() => assignTopic(s.topicId)}
            >
              {pickText(s.title, lang)} ({s.reason})
            </button>
          ))}
        </div>
      )}

      <div className="field">
        <label htmlFor="manual-topic-tag">Topic Tag</label>
        <select
          id="manual-topic-tag"
          className="select"
          value={currentAttempt?.topicId ?? ''}
          onChange={(e) => assignTopic(e.target.value)}
        >
          <option value="">-- Untagged --</option>
          {leafTopics.map((tp) => (
            <option key={tp.id} value={tp.id}>
              {pickText(tp.title, lang)}
            </option>
          ))}
        </select>
      </div>

      <form onSubmit={saveErrorEntry} className="card-box">
        <div className="field">
          <label htmlFor="err-reason">Error Reason</label>
          <select
            id="err-reason"
            className="select"
            value={reason}
            onChange={(e) => setReason(e.target.value as ErrorReason)}
          >
            {(Object.keys(ERROR_REASON_LABELS) as ErrorReason[]).map((r) => (
              <option key={r} value={r}>
                {pickText(ERROR_REASON_LABELS[r], lang)}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="err-note">One-line Correction Note</label>
          <input
            id="err-note"
            className="input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What is the exact fact or rule to remember?"
          />
        </div>

        <div className="chip-row" style={{ marginBottom: 0 }}>
          <button type="submit" className="btn-primary">
            Log Error
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              const tId = currentAttempt?.topicId ?? leafTopics[0]?.id ?? 'general';
              const correction = note.trim() || latestErrorForQ?.correctionNote || `Q${selectedQ} mistake`;
              onCreateFlashcardFromMistake(tId, `Mock ${mock.title} Q${selectedQ}`, correction);
              setToast('Flashcard created!');
              window.setTimeout(() => setToast(null), 2000);
            }}
          >
            1-tap Flashcard
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              const tId = currentAttempt?.topicId ?? leafTopics[0]?.id ?? 'general';
              onAddRevisionFromMistake(tId);
              setToast('Added to revision plan!');
              window.setTimeout(() => setToast(null), 2000);
            }}
          >
            1-tap Revision
          </button>
        </div>
        {toast && (
          <div className="mono" style={{ fontSize: 11, color: 'var(--green)', marginTop: 6 }}>
            {toast}
          </div>
        )}
      </form>

      {mock.errorLogs.length > 0 && (
        <div className="weak-list">
          {mock.errorLogs.map((el) => (
            <div key={el.id} className="weak-row">
              <div className="weak-info">
                <span className="weak-name">
                  Q{el.questionNumber} · {pickText(ERROR_REASON_LABELS[el.reason], lang)}
                </span>
                <span className="weak-evidence">{el.correctionNote}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </dialog>
  );
};
