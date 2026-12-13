import { describe, expect, it } from 'vitest';
import {
  exportFlashcardsToApkg,
  exportFlashcardsToCsv,
  importFlashcardsFromApkg,
  importFlashcardsFromCsv,
} from '../anki';
import { createNewFlashcard } from '../fsrsEngine';

describe('Anki .apkg & CSV import/export with sanitization', () => {
  it('round-trips Tamil & English flashcards via CSV and neutralizes formula injection', () => {
    const cards = [
      createNewFlashcard({
        id: 'c1',
        examId: 'tnpsc-group-4',
        topicId: 'g4-pa-u6-t1',
        front: 'திருக்குறள் அதிகாரங்கள்',
        back: '133 அதிகாரங்கள்',
        tags: ['tamil', 'thirukkural'],
      }),
      createNewFlashcard({
        id: 'c2',
        examId: 'tnpsc-group-4',
        topicId: 'g4-pa-u1-t1',
        front: '=CMD("calc")',
        back: 'Sanitized formula test',
      }),
    ];

    const csv = exportFlashcardsToCsv(cards);
    expect(csv).toContain("'=CMD");
    const reimported = importFlashcardsFromCsv(csv, 'tnpsc-group-4', 'g4-pa-u1-t1');
    expect(reimported).toHaveLength(2);
    expect(reimported[0].front).toBe('திருக்குறள் அதிகாரங்கள்');
    expect(reimported[0].back).toBe('133 அதிகாரங்கள்');
  });

  it('round-trips flashcards via real Anki .apkg zip+SQLite package', async () => {
    const cards = [
      createNewFlashcard({
        id: 'apkg-1',
        examId: 'tnpsc-group-4',
        topicId: 'g4-pa-u4-t1',
        front: 'Article 14',
        back: 'Equality before Law',
        tags: ['polity'],
      }),
      createNewFlashcard({
        id: 'apkg-2',
        examId: 'tnpsc-group-4',
        topicId: 'g4-pc-u1-t1',
        front: 'வல்லினம் மிகும் இடம்',
        back: 'அந்த, இந்த, எந்த',
        tags: ['ilakkanam'],
      }),
    ];

    const apkgBytes = await exportFlashcardsToApkg(cards, 'Thervu TNPSC');
    expect(apkgBytes.byteLength).toBeGreaterThan(1000);
    const parsed = await importFlashcardsFromApkg(apkgBytes, 'tnpsc-group-4', 'g4-pa-u4-t1');
    expect(parsed).toHaveLength(2);
    expect(parsed[0].front).toBe('Article 14');
    expect(parsed[1].front).toBe('வல்லினம் மிகும் இடம்');
  });
});
