import React, { useEffect, useRef, useState } from 'react';
import type { AppLanguage } from '../config/app';
import {
  buildReviewedSyllabusVersion,
  extractSyllabusFromPdfBytes,
  type ProposedSyllabusImport,
} from '../lib/syllabusImport';
import type { SyllabusNode, SyllabusVersion, VerificationStatus } from '../types/domain';

interface SyllabusImportModalProps {
  lang: AppLanguage;
  open: boolean;
  examId: string;
  onClose: () => void;
  onSaveSyllabus: (version: SyllabusVersion) => void;
}

export const SyllabusImportModal: React.FC<SyllabusImportModalProps> = ({
  open,
  examId,
  onClose,
  onSaveSyllabus,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [sourceUrl, setSourceUrl] = useState('https://www.tnpsc.gov.in/english/syllabus.html');
  const [versionLabel, setVersionLabel] = useState('Official PDF Review');
  const [verification, setVerification] = useState<VerificationStatus>('user_confirmed');
  const [reviewedChecked, setReviewedChecked] = useState(false);
  const [proposed, setProposed] = useState<ProposedSyllabusImport | null>(null);
  const [editableNodes, setEditableNodes] = useState<SyllabusNode[]>([]);
  const [corrections, setCorrections] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const res = await extractSyllabusFromPdfBytes(bytes);
      setProposed(res);
      setEditableNodes(res.proposedNodes);
      setCorrections(0);
      setReviewedChecked(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PDF parse failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = () => {
    const ver = buildReviewedSyllabusVersion({
      examId,
      versionLabel,
      effectiveCycle: 'Imported',
      nodes: editableNodes,
      userReviewed: reviewedChecked,
      correctionsCount: corrections,
      source: {
        sourceUrl,
        sourceTitle: versionLabel,
        conductingBody: 'Official Upload (User Reviewed)',
        retrievalDate: new Date().toISOString().slice(0, 10),
        verificationStatus: reviewedChecked ? verification : 'unverified',
      },
    });
    onSaveSyllabus(ver);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="pdf-import-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-header">
        <h1 id="pdf-import-title" className="dialog-title">
          Syllabus PDF Import &amp; Side-by-Side Review
        </h1>
        <button type="button" className="btn-ghost" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="field">
        <label htmlFor="imp-pdf-file">Upload Official Syllabus PDF (max 15 MB)</label>
        <input
          id="imp-pdf-file"
          type="file"
          accept=".pdf,application/pdf"
          className="input"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
          }}
        />
      </div>

      <div className="field">
        <label htmlFor="imp-src-url">Official Notification / PDF URL</label>
        <input
          id="imp-src-url"
          type="url"
          className="input"
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="imp-ver-label">Version Label</label>
        <input
          id="imp-ver-label"
          className="input"
          value={versionLabel}
          onChange={(e) => setVersionLabel(e.target.value)}
        />
      </div>

      {loading && <div className="mono">Parsing PDF locally inside sandbox...</div>}
      {errorMsg && (
        <div className="guardrail warn-notice" role="alert">
          <span>{errorMsg}</span>
        </div>
      )}

      {proposed && (
        <div>
          {proposed.needsOcrPages.length > 0 && (
            <div className="guardrail warn-notice" role="note">
              <span>
                Pages needing OCR / manual check: {proposed.needsOcrPages.join(', ')} (Tamil legacy font or scanned image).
              </span>
            </div>
          )}

          <div className="mono" style={{ fontSize: 11, marginBottom: 8 }}>
            Extracted {editableNodes.length} nodes across {proposed.pages.length} page(s) in{' '}
            {proposed.extractionMs}ms · Corrections recorded: {corrections}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
            <div style={{ border: '1px solid var(--hairline)', padding: 8, maxHeight: 240, overflowY: 'auto' }}>
              <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 4 }}>
                ORIGINAL PAGE TEXT
              </div>
              {proposed.pages.map((p) => (
                <div key={p.pageNumber} style={{ fontSize: 11, marginBottom: 8 }}>
                  <strong>Page {p.pageNumber}</strong>
                  {p.warning && <div style={{ color: 'var(--warn)' }}>{p.warning}</div>}
                  <div>{p.rawText.slice(0, 500)}</div>
                </div>
              ))}
            </div>

            <div style={{ border: '1px solid var(--hairline)', padding: 8, maxHeight: 240, overflowY: 'auto' }}>
              <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 4 }}>
                PROPOSED TOPIC TREE (EDITABLE)
              </div>
              {editableNodes.map((n, idx) => (
                <input
                  key={n.id}
                  aria-label={`Edit node ${idx + 1}`}
                  value={n.title.en}
                  onChange={(e) => {
                    const next = [...editableNodes];
                    next[idx] = { ...n, title: { ...n.title, en: e.target.value } };
                    setEditableNodes(next);
                    setCorrections((c) => c + 1);
                  }}
                  style={{
                    width: '100%',
                    fontSize: 11,
                    padding: '4px 6px',
                    marginBottom: 4,
                    border: '1px solid var(--hairline)',
                  }}
                />
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="imp-ver-status">Verification Status</label>
            <select
              id="imp-ver-status"
              className="select"
              value={verification}
              onChange={(e) => setVerification(e.target.value as VerificationStatus)}
            >
              <option value="user_confirmed">User confirmed against official PDF</option>
              <option value="official_verified">Verified official notification</option>
              <option value="unverified">Unverified draft</option>
            </select>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, marginBottom: 12 }}>
            <input
              type="checkbox"
              checked={reviewedChecked}
              onChange={(e) => setReviewedChecked(e.target.checked)}
            />
            <span>I reviewed the extracted tree side-by-side against the official page.</span>
          </label>

          <button type="button" className="btn-primary" style={{ width: '100%' }} onClick={handleSave}>
            Save Syllabus Version
          </button>
        </div>
      )}
    </dialog>
  );
};
