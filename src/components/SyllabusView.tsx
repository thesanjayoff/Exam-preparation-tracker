import React, { useMemo, useState } from 'react';
import type { AppLanguage } from '../config/app';
import { getTranslator, pickText } from '../i18n';
import { matchesBilingualQuery } from '../lib/tamil';
import { diffSyllabusVersions } from '../lib/syllabusDiff';
import type {
  ExamDefinition,
  SyllabusNode,
  SyllabusVersion,
  TopicProgress,
  TopicStatus,
} from '../types/domain';
import { TamilKeyboard } from './TamilKeyboard';

interface SyllabusViewProps {
  lang: AppLanguage;
  exam: ExamDefinition;
  syllabus: SyllabusVersion;
  previousSyllabus?: SyllabusVersion;
  progressMap: Record<string, TopicProgress>;
  onUpdateProgress: (topicId: string, patch: Partial<TopicProgress>) => void;
  onAddManualTopic: (node: SyllabusNode) => void;
  onExportSyllabusJson: () => void;
  onImportSyllabusJson: (file: File) => void;
  onOpenPdfImport: () => void;
}

const STATUS_OPTIONS: TopicStatus[] = [
  'not_started',
  'studying',
  'studied_once',
  'revised',
  'mastered',
];

export const SyllabusView: React.FC<SyllabusViewProps> = ({
  lang,
  exam,
  syllabus,
  previousSyllabus,
  progressMap,
  onUpdateProgress,
  onAddManualTopic,
  onExportSyllabusJson,
  onImportSyllabusJson,
  onOpenPdfImport,
}) => {
  const t = getTranslator(lang);
  const [query, setQuery] = useState('');
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);
  const [showDiff, setShowDiff] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newEn, setNewEn] = useState('');
  const [newTa, setNewTa] = useState('');
  const [newParent, setNewParent] = useState<string>('');
  const [newHours, setNewHours] = useState('4');

  const leafNodes = useMemo(() => {
    const parentIds = new Set(syllabus.nodes.map((n) => n.parentId).filter(Boolean));
    return syllabus.nodes.filter((n) => !parentIds.has(n.id));
  }, [syllabus.nodes]);

  const completedCount = useMemo(() => {
    return leafNodes.filter((n) => {
      const st = progressMap[n.id]?.status;
      return st === 'studied_once' || st === 'revised' || st === 'mastered';
    }).length;
  }, [leafNodes, progressMap]);

  const coveragePct = leafNodes.length > 0 ? Math.round((completedCount / leafNodes.length) * 100) : 0;

  const filteredNodes = useMemo(() => {
    if (!query.trim()) return syllabus.nodes;
    return syllabus.nodes.filter((n) =>
      matchesBilingualQuery(query, [n.title.en, n.title.ta, n.pageRef])
    );
  }, [syllabus.nodes, query]);

  const diffResult = useMemo(() => {
    if (!previousSyllabus) return null;
    return diffSyllabusVersions(previousSyllabus, syllabus, progressMap).report;
  }, [previousSyllabus, syllabus, progressMap]);

  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEn.trim()) return;
    const id = `custom-topic-${Date.now()}`;
    onAddManualTopic({
      id,
      parentId: newParent || null,
      level: newParent ? 'topic' : 'unit',
      title: { en: newEn.trim(), ta: newTa.trim() || undefined },
      estimatedHours: Math.max(1, Number(newHours) || 4),
      order: syllabus.nodes.length + 1,
    });
    setNewEn('');
    setNewTa('');
    setShowAddForm(false);
  };

  return (
    <div id="view-syllabus">
      <section className="band">
        <div className="band-header">
          <h1 className="band-title">{t.syllabusTree}</h1>
          <span className="mono" style={{ fontSize: 12, color: 'var(--green)' }}>
            {coveragePct}% ({completedCount}/{leafNodes.length})
          </span>
        </div>
        <div className="progress-track" style={{ height: 6, marginBottom: 12 }}>
          <div className="progress-fill" style={{ width: `${coveragePct}%` }} />
        </div>

        <div className="mono" style={{ fontSize: 10.5, color: 'var(--muted)', marginBottom: 10 }}>
          {syllabus.versionLabel} · {syllabus.source.verificationStatus} · {t.retrievedOn}:{' '}
          {syllabus.source.retrievalDate}
        </div>

        {exam.conflicts.length > 0 && (
          <div className="guardrail warn-notice" role="note" style={{ marginBottom: 10 }}>
            <div>
              <strong>{t.conflictDetected}:</strong> {exam.conflicts[0].officialClaim}
            </div>
          </div>
        )}

        <search>
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            <label htmlFor="syllabus-search" className="visually-hidden">
              {t.searchPlaceholder}
            </label>
            <input
              id="syllabus-search"
              type="search"
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
            />
            <button
              type="button"
              className={`btn-ghost ${showKeyboard ? 'active-chip' : ''}`}
              onClick={() => setShowKeyboard((s) => !s)}
              aria-pressed={showKeyboard}
            >
              தமிழ்
            </button>
          </div>
        </search>

        {showKeyboard && (
          <TamilKeyboard lang={lang} onInsert={(txt) => setQuery((q) => q + txt)} />
        )}

        <div className="chip-row" style={{ marginBottom: 0 }}>
          <button type="button" className="btn-ghost" onClick={onOpenPdfImport}>
            {t.importPdf}
          </button>
          <button type="button" className="btn-ghost" onClick={() => setShowAddForm((s) => !s)}>
            + {t.addTopic}
          </button>
          <button type="button" className="btn-ghost" onClick={onExportSyllabusJson}>
            {t.exportJson}
          </button>
          <label className="btn-ghost" style={{ cursor: 'pointer' }}>
            {t.importJson}
            <input
              type="file"
              accept=".json,application/json"
              className="visually-hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportSyllabusJson(file);
              }}
            />
          </label>
          {diffResult && (
            <button
              type="button"
              className={`btn-ghost ${showDiff ? 'active-chip' : ''}`}
              onClick={() => setShowDiff((d) => !d)}
            >
              {t.versionDiff}
            </button>
          )}
        </div>
      </section>

      {showDiff && diffResult && (
        <section className="band" aria-label="Syllabus version diff">
          <h2 className="band-sub-title" style={{ marginBottom: 8 }}>
            {diffResult.fromVersion} → {diffResult.toVersion}
          </h2>
          <div className="mono" style={{ fontSize: 11, color: 'var(--label)' }}>
            +{diffResult.added.length} added · -{diffResult.removed.length} removed · ⇄
            {diffResult.moved.length} moved · {diffResult.carriedOverProgressCount} progress carried over
          </div>
        </section>
      )}

      {showAddForm && (
        <section className="band">
          <form onSubmit={handleAddTopic}>
            <div className="field">
              <label htmlFor="new-topic-en">Topic Title (EN)</label>
              <input
                id="new-topic-en"
                className="input"
                required
                value={newEn}
                onChange={(e) => setNewEn(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="new-topic-ta">தலைப்பு (தமிழ் - Optional)</label>
              <input
                id="new-topic-ta"
                className="input"
                value={newTa}
                onChange={(e) => setNewTa(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="new-topic-parent">Parent Unit</label>
              <select
                id="new-topic-parent"
                className="select"
                value={newParent}
                onChange={(e) => setNewParent(e.target.value)}
              >
                <option value="">Top-level Unit / Paper</option>
                {syllabus.nodes
                  .filter((n) => n.level === 'paper' || n.level === 'unit')
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {pickText(n.title, lang)}
                    </option>
                  ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="new-topic-hours">Estimated Hours</label>
              <input
                id="new-topic-hours"
                type="number"
                min={1}
                max={200}
                className="input"
                value={newHours}
                onChange={(e) => setNewHours(e.target.value)}
              />
            </div>
            <div className="session-actions">
              <button type="submit" className="btn-primary">
                {t.save}
              </button>
              <button type="button" className="btn-ghost" onClick={() => setShowAddForm(false)}>
                {t.cancel}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="subview-list">
        {filteredNodes.map((node) => {
          const prog = progressMap[node.id];
          const status = prog?.status ?? 'not_started';
          const conf = prog?.confidence ?? 2;
          const isExpanded = expandedTopicId === node.id;
          const indentPx = node.level === 'paper' ? 0 : node.level === 'unit' ? 12 : 24;

          return (
            <div
              key={node.id}
              className="subview-row"
              style={{
                flexDirection: 'column',
                alignItems: 'stretch',
                paddingLeft: 18 + indentPx,
                backgroundColor: node.level === 'paper' ? 'var(--bg-cream)' : 'var(--bg)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <button
                  type="button"
                  onClick={() => setExpandedTopicId(isExpanded ? null : node.id)}
                  style={{
                    background: 'none',
                    border: 'none',
                    textAlign: 'left',
                    cursor: 'pointer',
                    color: 'var(--ink)',
                    flex: 1,
                    padding: 0,
                  }}
                >
                  <div
                    className="subview-row-title"
                    style={{ fontWeight: node.level === 'paper' ? 600 : 500 }}
                  >
                    {pickText(node.title, lang)}
                  </div>
                  <div className="subview-row-sub">
                    {node.pageRef ? `${node.pageRef} · ` : ''}
                    {prog ? `${prog.actualHours.toFixed(1)}h / ${prog.estimatedHours}h` : `${node.estimatedHours}h est`}
                    {node.isTamilNaduSpecific ? ' · TN' : ''}
                  </div>
                </button>
                <span
                  className={
                    status === 'mastered' || status === 'revised'
                      ? 'badge-green'
                      : status === 'studying'
                        ? 'badge-amber'
                        : 'badge-neutral'
                  }
                >
                  {t.statusLabels[status]}
                </span>
              </div>

              {isExpanded && (
                <div className="card-box" style={{ marginTop: 10, marginBottom: 0 }}>
                  <div className="field">
                    <label htmlFor={`status-${node.id}`}>Status</label>
                    <select
                      id={`status-${node.id}`}
                      className="select"
                      value={status}
                      onChange={(e) =>
                        onUpdateProgress(node.id, {
                          status: e.target.value as TopicStatus,
                          lastStudiedAt: new Date().toISOString().slice(0, 10),
                        })
                      }
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {t.statusLabels[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field" style={{ marginBottom: 6 }}>
                    <label>{t.confidenceLabel} (1–5)</label>
                    <div className="chip-row" style={{ marginBottom: 0 }}>
                      {([1, 2, 3, 4, 5] as const).map((level) => (
                        <button
                          key={level}
                          type="button"
                          className={`btn-ghost ${conf === level ? 'active-chip' : ''}`}
                          style={{ minHeight: 36, minWidth: 38 }}
                          onClick={() => onUpdateProgress(node.id, { confidence: level })}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
