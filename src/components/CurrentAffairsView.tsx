import React, { useMemo, useState } from 'react';
import type { AppLanguage } from '../config/app';
import { getTranslator, pickText } from '../i18n';
import type { CurrentAffairEntry, SyllabusNode } from '../types/domain';

interface CurrentAffairsViewProps {
  lang: AppLanguage;
  entries: CurrentAffairEntry[];
  topics: SyllabusNode[];
  onAddEntry: (entry: CurrentAffairEntry) => void;
  onCreateFlashcardFromCa: (entry: CurrentAffairEntry) => void;
}

const CA_TAGS = [
  'tamil_nadu',
  'polity',
  'economy',
  'science',
  'environment',
  'international',
  'static_gk',
];

export const CurrentAffairsView: React.FC<CurrentAffairsViewProps> = ({
  lang,
  entries,
  topics,
  onAddEntry,
  onCreateFlashcardFromCa,
}) => {
  const t = getTranslator(lang);
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedTags, setSelectedTags] = useState<string[]>(['tamil_nadu']);
  const [topicId, setTopicId] = useState(topics[0]?.id ?? '');
  const [period, setPeriod] = useState<'all' | '7d' | '30d'>('all');

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    onAddEntry({
      id: `ca-${Date.now()}`,
      date,
      link: link.trim() || 'https://www.tn.gov.in/',
      note: note.trim(),
      tags: selectedTags,
      topicIds: topicId ? [topicId] : [],
    });
    setLink('');
    setNote('');
  };

  const filtered = useMemo(() => {
    if (period === 'all') return entries;
    const days = period === '7d' ? 7 : 30;
    const cutoff = Date.now() - days * 86400000;
    return entries.filter((e) => new Date(e.date).getTime() >= cutoff);
  }, [entries, period]);

  return (
    <section className="band">
      <div className="band-header">
        <h2 className="band-title">{t.currentAffairsTitle}</h2>
        <div className="chip-row" style={{ marginBottom: 0 }}>
          {(['all', '7d', '30d'] as const).map((p) => (
            <button
              key={p}
              type="button"
              className={`btn-ghost ${period === p ? 'active-chip' : ''}`}
              style={{ minHeight: 30, fontSize: 10 }}
              onClick={() => setPeriod(p)}
            >
              {p === 'all' ? 'All' : p === '7d' ? 'Weekly' : 'Monthly'}
            </button>
          ))}
        </div>
      </div>

      <div className="guardrail" role="note">
        <span>
          Copyright-safe: store only a reference link and your own short note — never copied news article text.
        </span>
      </div>

      <form onSubmit={handleSubmit} className="card-box">
        <div className="field">
          <label htmlFor="ca-link">Source URL</label>
          <input
            id="ca-link"
            type="url"
            className="input"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://pib.gov.in/... or https://www.tn.gov.in/..."
          />
        </div>
        <div className="field">
          <label htmlFor="ca-note">Your Short Note (own words)</label>
          <textarea
            id="ca-note"
            className="textarea"
            required
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Key scheme, committee, or constitutional point..."
          />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div className="field">
            <label htmlFor="ca-date">Date</label>
            <input
              id="ca-date"
              type="date"
              className="input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="ca-topic">Syllabus Topic</label>
            <select
              id="ca-topic"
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
        </div>
        <div className="chip-row">
          {CA_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              className={`btn-ghost ${selectedTags.includes(tag) ? 'active-chip' : ''}`}
              style={{ minHeight: 30, fontSize: 10 }}
              onClick={() => toggleTag(tag)}
            >
              #{tag}
            </button>
          ))}
        </div>
        <button type="submit" className="btn-primary" style={{ width: '100%' }}>
          {t.save}
        </button>
      </form>

      <div className="weak-list">
        {filtered.map((entry) => (
          <div key={entry.id} className="card-box" style={{ marginBottom: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 500, marginBottom: 4 }}>{entry.note}</div>
            <div className="mono" style={{ fontSize: 10.5, color: 'var(--muted)', marginBottom: 6 }}>
              {entry.date} · {entry.tags.map((x) => `#${x}`).join(' ')} ·{' '}
              <a href={entry.link} target="_blank" rel="noopener noreferrer">
                Source Link
              </a>
            </div>
            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 32, fontSize: 10.5 }}
              onClick={() => onCreateFlashcardFromCa(entry)}
            >
              {entry.convertedToCardId ? 'Flashcard Created' : '1-tap Flashcard'}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
};
