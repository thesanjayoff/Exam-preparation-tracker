import { describe, expect, it } from 'vitest';
import { OFFICIAL_EXAMS } from '../../data/officialExams';
import { exportToIcs } from '../calendarExport';

describe('iCalendar (.ics) export', () => {
  it('exports valid VCALENDAR with exam dates and study plan blocks', () => {
    const ics = exportToIcs({
      examName: 'TNPSC Group 4',
      keyDates: [
        {
          id: 'kd-1',
          examId: 'tnpsc-group-4',
          cycleLabel: '2026',
          kind: 'exam_date',
          title: { en: 'Exam Day' },
          date: '2027-02-14',
          confirmedFromOfficialNotice: true,
          source: OFFICIAL_EXAMS[0].source,
        },
      ],
      plannedBlocks: [
        {
          id: 'b1',
          date: '2026-12-14',
          title: { en: 'Indian Polity' },
          kind: 'study',
          minutes: 45,
          reason: { en: 'Priority' },
          status: 'planned',
        },
        {
          id: 'b-rest',
          date: '2026-12-13',
          title: { en: 'Rest Day' },
          kind: 'rest',
          minutes: 0,
          reason: { en: 'Rest' },
          status: 'planned',
        },
      ],
    });

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270214');
    expect(ics).toContain('SUMMARY:TNPSC Group 4: Exam Day');
    expect(ics).toContain('SUMMARY:Thervu: Indian Polity');
    expect(ics).not.toContain('Rest Day');
    expect(ics).toContain('END:VCALENDAR');
  });
});
