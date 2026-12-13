import { describe, expect, it } from 'vitest';
import { createDemoDataset } from '../../data/demoData';
import {
  decryptPayload,
  deleteAllLocalData,
  encryptPayload,
  loadEncryptedVault,
  mergeVaultStatesForSync,
  saveEncryptedVault,
  type AppVaultState,
} from '../cryptoStorage';

describe('AES-GCM-256 encrypted local storage, E2EE sync merge & deletion', () => {
  const buildVault = (): AppVaultState => {
    const demo = createDemoDataset();
    return {
      version: 1,
      updatedAt: '2026-12-13T10:00:00Z',
      activeExamId: demo.activeExamId,
      customSyllabi: {},
      customKeyDates: [],
      progressMap: demo.progressMap,
      sessions: demo.sessions,
      flashcards: demo.flashcards,
      reviewLogs: demo.reviewLogs,
      mocks: demo.mocks,
      currentAffairs: demo.currentAffairs,
      pastPaperTags: demo.pastPaperTags,
      notes: demo.notes,
      plannerConfig: demo.plannerConfig,
      plannedBlocks: demo.plannedBlocks,
      wellbeing: demo.wellbeing,
      trash: [],
      editHistory: [],
    };
  };

  it('encrypts and decrypts payloads with PBKDF2 + AES-GCM and rejects wrong passphrases', async () => {
    const secret = 'தமிழ்-notes-secret-json';
    const encrypted = await encryptPayload(secret, 'my-strong-pin');
    expect(encrypted.ciphertextB64).not.toContain('secret');

    const decrypted = await decryptPayload(encrypted, 'my-strong-pin');
    expect(decrypted).toBe(secret);

    await expect(decryptPayload(encrypted, 'wrong-pin')).rejects.toThrow();
  });

  it('saves, loads, and permanently deletes encrypted IndexedDB vault', async () => {
    const vault = buildVault();
    await saveEncryptedVault(vault, 'pin-1234');
    const loaded = await loadEncryptedVault('pin-1234');
    expect(loaded?.activeExamId).toBe('tnpsc-group-4');
    expect(loaded?.mocks.length).toBe(6);

    await deleteAllLocalData();
    const afterWipe = await loadEncryptedVault('pin-1234');
    expect(afterWipe).toBeNull();
  });

  it('merges E2EE sync states append-only for logs and LWW-with-history for note edits', () => {
    const local = buildVault();
    const remote = buildVault();
    remote.sessions.push({
      id: 'remote-sess-99',
      examId: 'tnpsc-group-4',
      topicId: 'g4-pa-u4-t1',
      date: '2026-12-13',
      startedAt: '2026-12-13T06:00:00Z',
      plannedMinutes: 45,
      actualMinutes: 45,
      outcome: 'done',
    });
    remote.notes[0] = {
      ...remote.notes[0],
      markdown: 'Updated remotely',
      updatedAt: '2099-01-01',
    };

    const merged = mergeVaultStatesForSync(local, remote);
    expect(merged.sessions.some((s) => s.id === 'remote-sess-99')).toBe(true);
    expect(merged.notes[0].markdown).toBe('Updated remotely');
    expect(merged.editHistory.some((h) => h.entity === 'note')).toBe(true);
  });
});
