import { describe, expect, it } from 'vitest';
import { APP_CONFIG } from '../../config/app';
import {
  buildReviewedSyllabusVersion,
  extractSyllabusFromPdfBytes,
  parseSyllabusJsonSafely,
  parseSyllabusLinesToTree,
} from '../syllabusImport';

describe('Sandboxed syllabus PDF import, review guardrails & JSON safety', () => {
  it('parses hierarchical papers, units, and topics from bilingual text lines', () => {
    const nodes = parseSyllabusLinesToTree([
      {
        pageNumber: 1,
        text: [
          'Part A: General Studies (75 Questions)',
          'Unit I: General Science (5 Questions)',
          'Mechanics - Electricity and Magnetism - Light and Sound',
          'Unit IV: Indian Polity (15 Questions)',
          'Constitution of India - Fundamental Rights',
        ].join('\n'),
      },
    ]);

    expect(nodes.some((n) => n.level === 'paper' && n.title.en.includes('General Studies'))).toBe(true);
    expect(nodes.some((n) => n.level === 'unit' && n.title.en.includes('Indian Polity'))).toBe(true);
    expect(nodes.some((n) => n.level === 'topic' && n.title.en.includes('Fundamental Rights'))).toBe(true);
  });

  it('refuses to mark an unreviewed import as official_verified and enforces size limits', async () => {
    expect(() =>
      buildReviewedSyllabusVersion({
        examId: 'tnpsc-group-4',
        versionLabel: 'Draft',
        effectiveCycle: '2026',
        nodes: [],
        userReviewed: false,
        correctionsCount: 0,
        source: {
          sourceUrl: 'https://tnpsc.gov.in/',
          sourceTitle: 'TNPSC',
          conductingBody: 'TNPSC',
          retrievalDate: '2026-12-13',
          verificationStatus: 'official_verified',
        },
      })
    ).toThrow(/Unreviewed import/);

    const oversized = new Uint8Array(APP_CONFIG.maxImportFileBytes + 10);
    await expect(extractSyllabusFromPdfBytes(oversized)).rejects.toThrow(/safety limit/);
  });

  it('sanitizes untrusted JSON imports and defaults unreviewed imports to unverified', () => {
    const parsed = parseSyllabusJsonSafely(
      JSON.stringify({
        examId: 'tnpsc-group-4',
        versionLabel: '<script>alert(1)</script>2026',
        userReviewedBeforeSave: false,
        nodes: [
          {
            id: 'n1',
            parentId: null,
            level: 'unit',
            title: { en: 'Polity <img onerror=1>', ta: 'அரசியலமைப்பு' },
            estimatedHours: 10,
            order: 1,
          },
        ],
      })
    );
    expect(parsed.source.verificationStatus).toBe('unverified');
    expect(parsed.versionLabel).not.toContain('<script>');
    expect(parsed.nodes[0].title.ta).toBe('அரசியலமைப்பு');
  });
});
