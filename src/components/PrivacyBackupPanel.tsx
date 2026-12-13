import React, { useState } from 'react';
import type { AppLanguage } from '../config/app';
import { getTranslator } from '../i18n';
import {
  DPDP_PRIVACY_NOTICE,
  encryptPayload,
  decryptPayload,
  exportSessionsToCsv,
  mergeVaultStatesForSync,
  restoreFromBackupJson,
  type AppVaultState,
} from '../lib/cryptoStorage';

interface PrivacyBackupPanelProps {
  lang: AppLanguage;
  vault: AppVaultState;
  onRestoreVault: (restored: AppVaultState) => void;
  onSetAppPin: (pin: string) => Promise<void>;
  onDeleteAll: () => Promise<void>;
  onUndoTrash: (trashId: string) => void;
  onRecordBackup: () => void;
}

export const PrivacyBackupPanel: React.FC<PrivacyBackupPanelProps> = ({
  lang,
  vault,
  onRestoreVault,
  onSetAppPin,
  onDeleteAll,
  onUndoTrash,
  onRecordBackup,
}) => {
  const t = getTranslator(lang);
  const [pinInput, setPinInput] = useState('');
  const [syncPass, setSyncPass] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const daysSinceBackup = vault.lastBackupAt
    ? Math.floor((Date.now() - new Date(vault.lastBackupAt).getTime()) / 86400000)
    : 99;

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    downloadFile(
      JSON.stringify(vault, null, 2),
      `thervu-backup-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json'
    );
    onRecordBackup();
    setStatus('Full encrypted-vault JSON backup exported.');
  };

  const handleExportCsv = () => {
    downloadFile(
      exportSessionsToCsv(vault.sessions),
      `thervu-sessions-${new Date().toISOString().slice(0, 10)}.csv`,
      'text/csv;charset=utf-8'
    );
  };

  const handleRestore = async (file: File) => {
    try {
      const text = await file.text();
      const restored = restoreFromBackupJson(text);
      onRestoreVault(restored);
      setStatus('Backup restored cleanly.');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Restore failed');
    }
  };

  const handleExportE2eeSyncPack = async () => {
    if (!syncPass.trim()) {
      setStatus('Enter a sync passphrase to encrypt E2EE sync bundle.');
      return;
    }
    const bundle = await encryptPayload(JSON.stringify(vault), syncPass.trim());
    downloadFile(JSON.stringify(bundle), 'thervu-e2ee-sync.json', 'application/json');
    setStatus('E2EE sync file exported (AES-GCM-256).');
  };

  const handleImportE2eeSyncPack = async (file: File) => {
    if (!syncPass.trim()) {
      setStatus('Enter your sync passphrase first.');
      return;
    }
    try {
      const bundle = JSON.parse(await file.text());
      const json = await decryptPayload(bundle, syncPass.trim());
      const remote = restoreFromBackupJson(json);
      const merged = mergeVaultStatesForSync(vault, remote);
      onRestoreVault(merged);
      setStatus('E2EE sync merged cleanly (append-only logs + LWW edits).');
    } catch {
      setStatus('Failed to decrypt sync pack (check passphrase).');
    }
  };

  return (
    <section className="band">
      <div className="band-header">
        <h2 className="band-title">{t.privacyTitle}</h2>
      </div>

      {daysSinceBackup >= 7 && (
        <div className="guardrail warn-notice" role="note">
          <span>Backup reminder: Export a local JSON backup regularly so your study history is safe across device changes.</span>
        </div>
      )}

      {/* DPDP Privacy Notice */}
      <div className="card-box">
        <strong style={{ display: 'block', marginBottom: 6 }}>
          {lang === 'ta' ? 'தனியுரிமை அறிவிப்பு (DPDP சட்டம்)' : 'Plain-Language Privacy Notice (India DPDP Act)'}
        </strong>
        <ul style={{ paddingLeft: 18, fontSize: 12.5, color: 'var(--label)' }}>
          {DPDP_PRIVACY_NOTICE[lang].map((line, i) => (
            <li key={i} style={{ marginBottom: 4 }}>{line}</li>
          ))}
        </ul>
      </div>

      {/* Export & Restore */}
      <div className="chip-row">
        <button type="button" className="btn-primary" onClick={handleExportJson}>
          1-tap JSON Backup
        </button>
        <button type="button" className="btn-ghost" onClick={handleExportCsv}>
          Export Sessions CSV
        </button>
        <label className="btn-ghost" style={{ cursor: 'pointer' }}>
          Restore Wizard
          <input
            type="file"
            accept=".json,application/json"
            className="visually-hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleRestore(f);
            }}
          />
        </label>
      </div>

      {/* App Lock */}
      <div className="card-box">
        <div className="field">
          <label htmlFor="vault-pin">App Lock Passphrase / PIN (AES-GCM-256 at rest)</label>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              id="vault-pin"
              type="password"
              autoComplete="new-password"
              className="input"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Set local encryption PIN..."
            />
            <button
              type="button"
              className="btn-ghost"
              onClick={async () => {
                if (pinInput.trim().length < 4) {
                  setStatus('Use at least 4 characters for App Lock.');
                  return;
                }
                await onSetAppPin(pinInput.trim());
                setPinInput('');
                setStatus('Local vault re-encrypted with your PIN.');
              }}
            >
              Lock Vault
            </button>
          </div>
        </div>

        {/* Optional E2EE Sync */}
        <div className="field" style={{ marginBottom: 6 }}>
          <label htmlFor="sync-pass">Optional E2EE Device Sync (Phone ↔ Laptop)</label>
          <input
            id="sync-pass"
            type="password"
            autoComplete="new-password"
            className="input"
            value={syncPass}
            onChange={(e) => setSyncPass(e.target.value)}
            placeholder="Shared device passphrase..."
          />
        </div>
        <div className="chip-row" style={{ marginBottom: 0 }}>
          <button type="button" className="btn-ghost" onClick={() => void handleExportE2eeSyncPack()}>
            Export Encrypted Sync
          </button>
          <label className="btn-ghost" style={{ cursor: 'pointer' }}>
            Merge Encrypted Sync
            <input
              type="file"
              accept=".json,application/json"
              className="visually-hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportE2eeSyncPack(f);
              }}
            />
          </label>
        </div>
      </div>

      {/* Soft Delete Trash / Undo */}
      {vault.trash.length > 0 && (
        <div className="card-box">
          <strong style={{ display: 'block', marginBottom: 6 }}>Recently Deleted ({vault.trash.length})</strong>
          {vault.trash.map((item) => (
            <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 12.5 }}>{item.label}</span>
              <button type="button" className="btn-ghost" style={{ minHeight: 30 }} onClick={() => onUndoTrash(item.id)}>
                {t.undoAction}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Permanent Deletion */}
      <div className="card-box" style={{ borderColor: 'var(--warn)', marginBottom: 0 }}>
        {!confirmWipe ? (
          <button
            type="button"
            className="btn-ghost"
            style={{ color: 'var(--warn)', borderColor: 'var(--warn)', width: '100%' }}
            onClick={() => setConfirmWipe(true)}
          >
            Delete All Local Data Permanently
          </button>
        ) : (
          <div>
            <div style={{ fontSize: 12.5, marginBottom: 8 }}>
              This permanently erases your local encrypted database. Export a backup first if needed.
            </div>
            <div className="session-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setConfirmWipe(false)}
              >
                {t.cancel}
              </button>
              <button
                type="button"
                className="btn-primary"
                style={{ backgroundColor: 'var(--warn)', color: '#fff' }}
                onClick={() => void onDeleteAll()}
              >
                Confirm Erase Everything
              </button>
            </div>
          </div>
        )}
      </div>

      {status && (
        <div className="mono" role="status" style={{ fontSize: 11, color: 'var(--green)', marginTop: 8 }}>
          {status}
        </div>
      )}
    </section>
  );
};
