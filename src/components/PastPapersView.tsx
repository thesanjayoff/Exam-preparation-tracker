import React, { useMemo, useState } from 'react';
import type { AppLanguage } from '../config/app';
import { getTranslator, pickText } from '../i18n';
import type { PastPaperTag, SyllabusNode } from '../types/domain';

interface PastPapersViewProps {
  lang: AppLanguage;
  examId: string;
  tags: PastPaperTag[];
  topics: SyllabusNode[];
  onAddTag: (tag: PastPaperTag) => void;
  onImportSharedTags: (tags: PastPaperTag[]) => void;
}

export const PastPapersView: React.FC<PastPapersViewProps> = ({
  lang,
  examId,
  tags,
  topics,
  onAddTag,
  onImportSharedTags,
}) => {
  const t = getTranslator(lang);
  const [year, setYear] = useState('2024');
  const [qNum, setQNum] = useState('1');
  const [marks, setMarks] = useState('1.5');
  const [topicId, setTopicId] = useState(topics[0]?.id ?? '');
  const [officialUrl, setOfficialUrl] = useState('https://www.tnpsc.gov.in/english/previous_question_papers.html');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const weightageRows = useMemo(() => {
    const counts = new Map<string, { count: number; totalMarks: number; years: Set<number> }>();
    for (const tag of tags) {
      const curr = counts.get(tag.topicId) ?? { count: 0, totalMarks: 0, years: new Set<number>() };
      curr.count++;
      curr.totalMarks += tag.marks;
      curr.years.add(tag.year);
      counts.set(tag.topicId, curr);
    }
    const maxCount = Math.max(1, ...Array.from(counts.values()).map((v) => v.count));
    return Array.from(counts.entries())
      .map(([tId, info]) => ({
        topicId: tId,
        title: topics.find((n) => n.id === tId)?.title ?? { en: tId },
        count: info.count,
        totalMarks: info.totalMarks,
        years: Array.from(info.years).sort().join(', '),
        pctOfMax: Math.round((info.count / maxCount) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  }, [tags, topics]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicId) return;
    onAddTag({
      id: `pyq-${Date.now()}`,
      examId,
      year: Number(year) || 2024,
      paperId: 'official-paper',
      questionNumber: Number(qNum) || 1,
      topicId,
      marks: Number(marks) || 1.5,
      officialPaperUrl: officialUrl,
    });
  };

  const handleExportTags = () => {
    const payload = JSON.stringify({ attribution: 'Exported from Thervu user tags', tags }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pyq-tags-${examId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportTags = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as { attribution?: string; tags?: PastPaperTag[] };
      if (!Array.isArray(parsed.tags)) throw new Error('Invalid tag file');
      const attr = parsed.attribution || file.name;
      const sanitized = parsed.tags.map((item, i) => ({
        ...item,
        id: `pyq-imp-${Date.now()}-${i}`,
        attribution: attr,
      }));
      onImportSharedTags(sanitized);
      setStatusMsg(`Imported ${sanitized.length} PYQ tags (Attribution: ${attr})`);
    } catch {
      setStatusMsg('Could not parse shared tag file.');
    }
  };

  return (
    <section className="band">
      <div className="band-header">
        <h2 className="band-title">{t.pastPapersTitle}</h2>
      </div>

      <div className="guardrail" role="note">
        <span>
          Respect copyright: store question number, year, topic tag, and official conducting-body PDF link only — never copied question text.
        </span>
      </div>

      <form onSubmit={handleAdd} className="card-box">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
          <div className="field">
            <label htmlFor="pyq-year">Year</label>
            <input id="pyq-year" type="number" className="input" value={year} onChange={(e) => setYear(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="pyq-q">Q#</label>
            <input id="pyq-q" type="number" className="input" value={qNum} onChange={(e) => setQNum(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="pyq-m">Marks</label>
            <input id="pyq-m" type="number" step="0.5" className="input" value={marks} onChange={(e) => setMarks(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="pyq-topic">Syllabus Topic</label>
          <select id="pyq-topic" className="select" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
            {topics.map((tp) => (
              <option key={tp.id} value={tp.id}>
                {pickText(tp.title, lang)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pyq-url">Official Paper Link</label>
          <input id="pyq-url" type="url" className="input" value={officialUrl} onChange={(e) => setOfficialUrl(e.target.value)} />
        </div>
        <div className="chip-row" style={{ marginBottom: 0 }}>
          <button type="submit" className="btn-primary">Tag PYQ</button>
          <button type="button" className="btn-ghost" onClick={handleExportTags}>Export Tags</button>
          <label className="btn-ghost" style={{ cursor: 'pointer' }}>
            Import Tag Pack
            <input
              type="file"
              accept=".json,application/json"
              className="visually-hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportTags(f);
              }}
            />
          </label>
        </div>
      </form>

      {statusMsg && <div className="mono" style={{ fontSize: 11, color: 'var(--green)', marginBottom: 8 }}>{statusMsg}</div>}

      <h3 className="band-sub-title" style={{ marginBottom: 8 }}>Topic Frequency &amp; Weightage</h3>
      <div className="weak-list">
        {weightageRows.map((row) => (
          <div key={row.topicId} className="card-box" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ fontSize: 13.5, fontWeight: 500 }}>{pickText(row.title, lang)}</span>
              <span className="mono" style={{ fontSize: 11 }}>
                {row.count} Qs · {row.totalMarks} marks ({row.years})
              </span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${row.pctOfMax}%` }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
