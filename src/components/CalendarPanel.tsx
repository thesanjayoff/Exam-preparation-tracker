import React, { useState } from 'react';
import type { AppLanguage } from '../config/app';
import { getTranslator, pickText } from '../i18n';
import { exportToIcs } from '../lib/calendarExport';
import type { ExamDefinition, KeyDateRecord, PlannedBlock } from '../types/domain';

interface CalendarPanelProps {
  lang: AppLanguage;
  exam: ExamDefinition;
  customDates: KeyDateRecord[];
  plannedBlocks: PlannedBlock[];
  onAddCustomDate: (record: KeyDateRecord) => void;
}

export const CalendarPanel: React.FC<CalendarPanelProps> = ({
  lang,
  exam,
  customDates,
  plannedBlocks,
  onAddCustomDate,
}) => {
  const t = getTranslator(lang);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [sourceUrl, setSourceUrl] = useState(exam.officialNotificationPortalUrl);
  const [confirmed, setConfirmed] = useState(false);

  const allDates = [...exam.keyDates, ...customDates];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    onAddCustomDate({
      id: `kd-custom-${Date.now()}`,
      examId: exam.id,
      cycleLabel: exam.cycle,
      kind: 'custom',
      title: { en: title.trim() },
      date,
      confirmedFromOfficialNotice: confirmed,
      source: {
        sourceUrl: sourceUrl.trim() || exam.officialNotificationPortalUrl,
        sourceTitle: confirmed ? 'Official Notice (User Verified)' : 'Manual Target Date',
        conductingBody: exam.conductingBody,
        retrievalDate: new Date().toISOString().slice(0, 10),
        verificationStatus: confirmed ? 'user_confirmed' : 'unverified',
      },
    });
    setTitle('');
    setDate('');
    setConfirmed(false);
  };

  const handleDownloadIcs = () => {
    const ics = exportToIcs({
      examName: pickText(exam.shortName, lang),
      keyDates: allDates,
      plannedBlocks,
    });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exam.id}-schedule.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="band">
      <div className="band-header">
        <h2 className="band-title">{t.calendarTitle}</h2>
        <button type="button" className="btn-primary" style={{ flex: '0 0 auto' }} onClick={handleDownloadIcs}>
          Export .ics
        </button>
      </div>

      <div className="guardrail" role="note">
        <span>
          Always verify exam dates on{' '}
          <a href={exam.officialNotificationPortalUrl} target="_blank" rel="noopener noreferrer">
            {exam.conductingBody} Official Portal
          </a>
          .
        </span>
      </div>

      <form onSubmit={handleAdd} className="card-box">
        <div className="field">
          <label htmlFor="kd-title">Exam / Milestone Name</label>
          <input id="kd-title" className="input" required value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="kd-date">Date</label>
          <input id="kd-date" type="date" className="input" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="kd-src">Official Notice URL</label>
          <input id="kd-src" type="url" className="input" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, marginBottom: 10 }}>
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          <span>Confirmed from official notice</span>
        </label>
        <button type="submit" className="btn-ghost" style={{ width: '100%' }}>
          + Add Date
        </button>
      </form>

      <div className="weak-list">
        {allDates.map((kd) => (
          <div key={kd.id} className="weak-row">
            <div className="weak-info">
              <span className="weak-name">{pickText(kd.title, lang)}</span>
              <span className="weak-evidence">
                {kd.date} · {kd.source.verificationStatus} · Retrieved {kd.source.retrievalDate}
              </span>
            </div>
            <span className={kd.confirmedFromOfficialNotice ? 'badge-green' : 'badge-amber'}>
              {kd.confirmedFromOfficialNotice ? 'Official' : 'Pending'}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
};
