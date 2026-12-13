import React, { useMemo, useState } from 'react';
import type { AppLanguage } from '../config/app';
import { getTranslator, pickText } from '../i18n';
import {
  parseNotionOrMarkdownImport,
  renderSafeMarkdownHtml,
} from '../lib/markdown';
import { matchesBilingualQuery } from '../lib/tamil';
import type { StudyNote, SyllabusNode } from '../types/domain';
import { TamilKeyboard } from './TamilKeyboard';

interface NotesViewProps {
  lang: AppLanguage;
  examId: string;
  notes: StudyNote[];
  topics: SyllabusNode[];
  onAddNote: (note: StudyNote) => void;
  onAddNotesBulk: (notes: StudyNote[]) => void;
  onCreateCardFromNote: (note: StudyNote) => void;
}

export const NotesView: React.FC<NotesViewProps> = ({
  lang,
  examId,
  notes,
  topics,
  onAddNote,
  onAddNotesBulk,
  onCreateCardFromNote,
}) => {
  const t = getTranslator(lang);
  const [query, setQuery] = useState('');
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [title, setTitle] = useState('');
  const [markdown, setMarkdown] = useState('');
  const [topicId, setTopicId] = useState(topics[0]?.id ?? '');
  const [rereadDays, setRereadDays] = useState('7');

  const filtered = useMemo(() => {
    if (!query.trim()) return notes;
    return notes.filter((n) =>
      matchesBilingualQuery(query, [n.title, n.markdown, ...n.tags])
    );
  }, [notes, query]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !markdown.trim()) return;
    const days = Number(rereadDays) || 0;
    const nextRereadAt =
      days > 0 ? new Date(Date.now() + days * 86400000).toISOString().slice(0, 10) : undefined;
    onAddNote({
      id: `note-${Date.now()}`,
      examId,
      topicId,
      title: title.trim(),
      markdown: markdown.trim(),
      tags: ['note'],
      updatedAt: new Date().toISOString().slice(0, 10),
      rereadReminderDays: days > 0 ? days : undefined,
      nextRereadAt,
    });
    setTitle('');
    setMarkdown('');
  };

  const handleImport = async (file: File) => {
    const text = await file.text();
    const imported = parseNotionOrMarkdownImport(file.name, text, examId, topicId);
    onAddNotesBulk(imported);
  };

  return (
    <section className="band">
      <div className="band-header">
        <h2 className="band-title">{t.notesTitle}</h2>
        <label className="btn-ghost" style={{ cursor: 'pointer', minHeight: 32 }}>
          Import Notion/MD
          <input
            type="file"
            accept=".md,.markdown,.csv,.txt"
            className="visually-hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImport(f);
            }}
          />
        </label>
      </div>

      <search>
        <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
          <label htmlFor="notes-search" className="visually-hidden">
            Search notes
          </label>
          <input
            id="notes-search"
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
          >
            தமிழ்
          </button>
        </div>
      </search>

      {showKeyboard && (
        <TamilKeyboard
          lang={lang}
          onInsert={(txt) => setMarkdown((m) => m + txt)}
        />
      )}

      <form onSubmit={handleSave} className="card-box">
        <div className="field">
          <label htmlFor="note-title">Note Title</label>
          <input
            id="note-title"
            className="input"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="note-md">Markdown (Tamil &amp; English supported)</label>
          <textarea
            id="note-md"
            className="textarea"
            required
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
          />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div className="field">
            <label htmlFor="note-topic">Topic</label>
            <select
              id="note-topic"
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
            <label htmlFor="note-reread">Re-read reminder (days)</label>
            <input
              id="note-reread"
              type="number"
              min={0}
              max={90}
              className="input"
              value={rereadDays}
              onChange={(e) => setRereadDays(e.target.value)}
            />
          </div>
        </div>
        <button type="submit" className="btn-primary" style={{ width: '100%' }}>
          {t.save}
        </button>
      </form>

      <div className="weak-list">
        {filtered.map((n) => (
          <article key={n.id} className="card-box" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <strong>{n.title}</strong>
              <span className="mono" style={{ fontSize: 10, color: 'var(--muted)' }}>
                {n.updatedAt}
                {n.nextRereadAt ? ` · Re-read ${n.nextRereadAt}` : ''}
              </span>
            </div>
            <div
              style={{ fontSize: 13, lineHeight: 1.5, marginBottom: 8 }}
              dangerouslySetInnerHTML={{ __html: renderSafeMarkdownHtml(n.markdown) }}
            />
            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 32, fontSize: 10.5 }}
              onClick={() => onCreateCardFromNote(n)}
            >
              1-tap Flashcard from Note
            </button>
          </article>
        ))}
      </div>
    </section>
  );
};
