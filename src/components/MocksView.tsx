import React, { useMemo, useState } from 'react';
import type { AppLanguage } from '../config/app';
import { getTranslator } from '../i18n';
import {
  applyFinalAnswerKey,
  parseFastResponsesPaste,
  scoreMockTest,
} from '../lib/mockScoring';
import type {
  BilingualText,
  ExamDefinition,
  MarkingScheme,
  MockQuestionAttempt,
  MockTest,
  SyllabusNode,
} from '../types/domain';

interface MocksViewProps {
  lang: AppLanguage;
  exam: ExamDefinition;
  mocks: MockTest[];
  topics: SyllabusNode[];
  onAddMock: (mock: MockTest) => void;
  onUpdateMock: (mock: MockTest) => void;
  onOpenReview: (mockId: string) => void;
  readinessLabel: BilingualText;
}

export const MocksView: React.FC<MocksViewProps> = ({
  lang,
  exam,
  mocks,
  onAddMock,
  onUpdateMock,
  onOpenReview,
  readinessLabel,
}) => {
  const t = getTranslator(lang);
  const [showBuilder, setShowBuilder] = useState(false);
  const [title, setTitle] = useState('');
  const [sourceLabel, setSourceLabel] = useState('Official PYQ / Self Practice');
  const [numQ, setNumQ] = useState(20);
  const [keyStatus, setKeyStatus] = useState<'tentative' | 'final'>('tentative');
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [tapAttempts, setTapAttempts] = useState<MockQuestionAttempt[]>(() =>
    Array.from({ length: 20 }, (_, i) => ({
      questionNumber: i + 1,
      sectionId: exam.stages[0]?.papers[0]?.id ?? 'default',
      questionType: 'MCQ',
      userAnswer: null,
      tentativeKeyAnswer: 'A',
    }))
  );

  const schemesBySection = useMemo(() => {
    const map: Record<string, MarkingScheme> = {};
    for (const st of exam.stages) {
      for (const p of st.papers) {
        map[p.id] = p.markingScheme;
      }
    }
    return map;
  }, [exam]);

  const resizeTapper = (count: number) => {
    setNumQ(count);
    const defaultSec = exam.stages[0]?.papers[0]?.id ?? 'default';
    setTapAttempts(
      Array.from({ length: count }, (_, i) => ({
        questionNumber: i + 1,
        sectionId: defaultSec,
        questionType: 'MCQ',
        userAnswer: tapAttempts[i]?.userAnswer ?? null,
        tentativeKeyAnswer: tapAttempts[i]?.tentativeKeyAnswer ?? 'A',
      }))
    );
  };

  const handleSaveMock = (e: React.FormEvent) => {
    e.preventDefault();
    const defaultSec = exam.stages[0]?.papers[0]?.id ?? 'default';
    const attempts = pasteMode
      ? parseFastResponsesPaste(pasteText, defaultSec)
      : tapAttempts;
    if (attempts.length === 0) return;

    const newMock: MockTest = {
      id: `mock-${Date.now()}`,
      examId: exam.id,
      paperId: defaultSec,
      title: title.trim() || `${exam.shortName.en} Mock (${attempts.length} Qs)`,
      sourceLabel,
      date: new Date().toISOString().slice(0, 10),
      durationMinutes: Math.max(30, Math.round(attempts.length * 0.9)),
      keyStatus,
      attempts,
      errorLogs: [],
    };
    onAddMock(newMock);
    setShowBuilder(false);
    setTitle('');
    setPasteText('');
  };

  const handlePromoteToFinal = (mock: MockTest) => {
    const map: Record<number, string> = {};
    for (const a of mock.attempts) {
      if (a.tentativeKeyAnswer) map[a.questionNumber] = a.tentativeKeyAnswer;
    }
    onUpdateMock(applyFinalAnswerKey(mock, map));
  };

  return (
    <div id="view-mocks">
      <section className="band">
        <div className="band-header">
          <h1 className="band-title">{t.mocksTitle}</h1>
          <span className="mono" style={{ fontSize: 11, color: 'var(--green)' }}>
            {lang === 'ta' ? readinessLabel.ta : readinessLabel.en}
          </span>
        </div>

        <div className="guardrail" role="note" style={{ marginBottom: 12 }}>
          <span>{t.readinessNotice}</span>
        </div>

        <button
          type="button"
          className="btn-primary"
          style={{ width: '100%' }}
          onClick={() => setShowBuilder((s) => !s)}
        >
          + {t.newMock}
        </button>
      </section>

      {showBuilder && (
        <section className="band">
          <form onSubmit={handleSaveMock}>
            <div className="field">
              <label htmlFor="mock-title">Test Title</label>
              <input
                id="mock-title"
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. TNPSC Group 4 Official PYQ 2024"
              />
            </div>

            <div className="field">
              <label htmlFor="mock-source">Source</label>
              <input
                id="mock-source"
                className="input"
                value={sourceLabel}
                onChange={(e) => setSourceLabel(e.target.value)}
              />
            </div>

            <div className="chip-row">
              <button
                type="button"
                className={`btn-ghost ${!pasteMode ? 'active-chip' : ''}`}
                onClick={() => setPasteMode(false)}
              >
                Fast Tapper
              </button>
              <button
                type="button"
                className={`btn-ghost ${pasteMode ? 'active-chip' : ''}`}
                onClick={() => setPasteMode(true)}
              >
                Paste CSV / Strip
              </button>
              <button
                type="button"
                className={`btn-ghost ${keyStatus === 'tentative' ? 'active-chip' : ''}`}
                onClick={() => setKeyStatus('tentative')}
              >
                {t.tentativeKey}
              </button>
              <button
                type="button"
                className={`btn-ghost ${keyStatus === 'final' ? 'active-chip' : ''}`}
                onClick={() => setKeyStatus('final')}
              >
                {t.finalKey}
              </button>
            </div>

            {pasteMode ? (
              <div className="field">
                <label htmlFor="mock-paste">
                  Paste rows (qNum,userAns,keyAns) or space-separated (A B - D)
                </label>
                <textarea
                  id="mock-paste"
                  className="textarea"
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={'1,A,A\n2,B,C\n3,-,D'}
                />
              </div>
            ) : (
              <div>
                <div className="field">
                  <label htmlFor="mock-qcount">Questions ({numQ})</label>
                  <select
                    id="mock-qcount"
                    className="select"
                    value={numQ}
                    onChange={(e) => resizeTapper(Number(e.target.value))}
                  >
                    <option value={10}>10 Questions (Quick)</option>
                    <option value={20}>20 Questions</option>
                    <option value={50}>50 Questions</option>
                    <option value={100}>100 Questions</option>
                    <option value={200}>200 Questions</option>
                  </select>
                </div>

                <div style={{ maxHeight: 260, overflowY: 'auto', border: '1px solid var(--hairline)', marginBottom: 12 }}>
                  {tapAttempts.map((q, idx) => (
                    <div
                      key={q.questionNumber}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 4,
                        padding: '6px 8px',
                        borderBottom: '1px solid var(--hairline)',
                      }}
                    >
                      <span className="mono" style={{ fontSize: 11, width: 28 }}>
                        Q{q.questionNumber}
                      </span>
                      <div style={{ display: 'flex', gap: 3 }}>
                        {['A', 'B', 'C', 'D', '-'].map((opt) => {
                          const val = opt === '-' ? null : opt;
                          const active = q.userAnswer === val;
                          return (
                            <button
                              key={opt}
                              type="button"
                              className={`btn-ghost ${active ? 'active-chip' : ''}`}
                              style={{ minHeight: 30, minWidth: 30, padding: '0 6px', fontSize: 11 }}
                              onClick={() => {
                                const next = [...tapAttempts];
                                next[idx] = { ...q, userAnswer: val };
                                setTapAttempts(next);
                              }}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      <select
                        aria-label={`Key for Q${q.questionNumber}`}
                        value={q.tentativeKeyAnswer ?? 'A'}
                        onChange={(e) => {
                          const next = [...tapAttempts];
                          next[idx] = { ...q, tentativeKeyAnswer: e.target.value };
                          setTapAttempts(next);
                        }}
                        style={{
                          fontSize: 11,
                          padding: '3px 4px',
                          border: '1px solid var(--hairline)',
                        }}
                      >
                        <option value="A">K:A</option>
                        <option value="B">K:B</option>
                        <option value="C">K:C</option>
                        <option value="D">K:D</option>
                        <option value="MTA">MTA</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="session-actions">
              <button type="submit" className="btn-primary">
                {t.save}
              </button>
              <button type="button" className="btn-ghost" onClick={() => setShowBuilder(false)}>
                {t.cancel}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="subview-list">
        {mocks.map((m) => {
          const score = scoreMockTest(m, schemesBySection);
          const taggedCount = m.attempts.filter((a) => Boolean(a.topicId)).length;
          return (
            <div key={m.id} className="subview-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div className="subview-row-left">
                  <span className="subview-row-title">{m.title}</span>
                  <span className="subview-row-sub">
                    {score.netMarks}/{score.maxMarks} · {score.accuracyPct}% acc · {taggedCount}/{m.attempts.length} tagged · {m.date}
                  </span>
                </div>
                <span className={m.keyStatus === 'tentative' ? 'badge-amber' : 'badge-green'}>
                  {m.keyStatus === 'tentative' ? t.tentativeKey : t.finalKey}
                </span>
              </div>
              <div className="chip-row" style={{ marginTop: 8, marginBottom: 0 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ minHeight: 32, fontSize: 10.5 }}
                  onClick={() => onOpenReview(m.id)}
                >
                  Tag Questions &amp; {t.errorLogTitle} ({m.errorLogs.length})
                </button>
                {m.keyStatus === 'tentative' && (
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ minHeight: 32, fontSize: 10.5 }}
                    onClick={() => handlePromoteToFinal(m)}
                  >
                    {t.rescoreFinal}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
