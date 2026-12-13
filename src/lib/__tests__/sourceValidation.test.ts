import { describe, expect, it } from 'vitest';
import { OFFICIAL_EXAMS, OFFICIAL_SYLLABI, VERIFIED_HELPLINES } from '../../data/officialExams';
import { auditExamIntegrity, resolveSourceConflict } from '../sourceValidation';

describe('Official source validation & conflict resolution', () => {
  it('verifies all starter official exams and syllabi have source URLs and retrieval dates', () => {
    expect(OFFICIAL_EXAMS.length).toBeGreaterThanOrEqual(5);
    for (const exam of OFFICIAL_EXAMS) {
      const issues = auditExamIntegrity(exam, OFFICIAL_SYLLABI[exam.id]);
      expect(issues).toEqual([]);
    }
  });

  it('rejects unreviewed syllabus marked as official_verified', () => {
    const exam = OFFICIAL_EXAMS[0];
    const unreviewed = {
      ...OFFICIAL_SYLLABI[exam.id],
      userReviewedBeforeSave: false,
    };
    const issues = auditExamIntegrity(exam, unreviewed);
    expect(issues.some((i) => i.recordPath.endsWith('.review'))).toBe(true);
  });

  it('always resolves secondary-source conflicts in favor of official notification', () => {
    const res = resolveSourceConflict({
      field: 'TNPSC Group 4 GS Units',
      officialValue: '6 Units in Part A General Studies',
      officialSourceUrl: 'https://tnpsc.gov.in/static_pdf/syllabus/496_Group%20IV%20Syllabus.pdf',
      secondaryValue: '10 Units in General Studies',
      secondarySourceName: 'Coaching Blog',
      recordedDate: '2026-12-13',
    });

    expect(res.winningValue).toBe('6 Units in Part A General Studies');
    expect(res.conflict).not.toBeNull();
    expect(res.conflict?.resolvedTo).toBe('official');
  });

  it('ensures every helpline has a verified date and source URL', () => {
    for (const h of VERIFIED_HELPLINES) {
      expect(h.sourceUrl).toMatch(/^https:\/\//);
      expect(h.verifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(h.number.length).toBeGreaterThan(3);
    }
  });
});
