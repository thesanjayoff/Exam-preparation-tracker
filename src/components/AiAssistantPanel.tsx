import React, { useState } from 'react';
import type { AppLanguage } from '../config/app';
import { getTranslator, pickText } from '../i18n';
import {
  buildRedactedAiPreview,
  createAiDraftFlashcard,
  executeAiRequest,
  type AiConfig,
  type AiPayloadPreview,
} from '../lib/aiAssistant';
import type { Flashcard, StudyNote, SyllabusNode } from '../types/domain';

interface AiAssistantPanelProps {
  lang: AppLanguage;
  examId: string;
  config: AiConfig;
  notes: StudyNote[];
  topics: SyllabusNode[];
  onUpdateConfig: (next: AiConfig) => void;
  onSaveAiFlashcard: (card: Flashcard) => void;
}

export const AiAssistantPanel: React.FC<AiAssistantPanelProps> = ({
  lang,
  examId,
  config,
  notes,
  topics,
  onUpdateConfig,
  onSaveAiFlashcard,
}) => {
  const t = getTranslator(lang);
  const [task, setTask] = useState<AiPayloadPreview['task']>('notes_qa');
  const [input, setInput] = useState('');
  const [preview, setPreview] = useState<AiPayloadPreview | null>(null);
  const [output, setOutput] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [topicId, setTopicId] = useState(topics[0]?.id ?? 'general');

  const handleBuildPreview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!input.trim()) return;
    setPreview(buildRedactedAiPreview({ config, task, userInput: input, notes }));
  };

  const handleSendConfirmed = async () => {
    if (!preview) return;
    setError(null);
    try {
      const res = await executeAiRequest(config, preview, true);
      setOutput(res.outputText);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI request failed');
    }
  };

  return (
    <section className="band">
      <div className="band-header">
        <h2 className="band-title">{t.aiTitle}</h2>
        <span className={config.enabled ? 'badge-amber' : 'badge-neutral'}>
          {config.enabled ? 'Opted In' : 'OFF (Default)'}
        </span>
      </div>

      <div className="guardrail" role="note">
        <span>
          AI is optional &amp; off by default. Never used for official exam dates, cut-offs, or PYQs. Every payload is redacted and previewed before sending.
        </span>
      </div>

      <div className="card-box">
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 10 }}>
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) =>
              onUpdateConfig({
                ...config,
                enabled: e.target.checked,
                provider: e.target.checked && config.provider === 'none' ? 'local-ollama' : config.provider,
              })
            }
          />
          <span>Enable optional AI assistant (local model or BYO endpoint)</span>
        </label>

        {config.enabled && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div className="field">
              <label htmlFor="ai-prov">Provider</label>
              <select
                id="ai-prov"
                className="select"
                value={config.provider}
                onChange={(e) =>
                  onUpdateConfig({ ...config, provider: e.target.value as AiConfig['provider'] })
                }
              >
                <option value="local-ollama">Local Ollama (On-device)</option>
                <option value="openai-compatible">OpenAI-compatible endpoint</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="ai-model">Model</label>
              <input
                id="ai-model"
                className="input"
                value={config.model}
                onChange={(e) => onUpdateConfig({ ...config, model: e.target.value })}
              />
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleBuildPreview} className="card-box">
        <div className="field">
          <label htmlFor="ai-task">Task (Over your own notes only)</label>
          <select
            id="ai-task"
            className="select"
            value={task}
            onChange={(e) => setTask(e.target.value as AiPayloadPreview['task'])}
          >
            <option value="notes_qa">Answer Q&amp;A over my notes (with citations)</option>
            <option value="flashcard_draft">Draft flashcards from my note</option>
            <option value="mistake_explain">Explain a mistake simply (EN/TA)</option>
            <option value="translate_ta_en">Translate note (Tamil ↔ English)</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="ai-input">Your Query / Note Text</label>
          <textarea
            id="ai-input"
            className="textarea"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question over your notes or paste your own note..."
          />
        </div>

        <button type="submit" className="btn-ghost" style={{ width: '100%' }}>
          Preview Redacted Payload (No network call yet)
        </button>
      </form>

      {preview && (
        <div className="card-box">
          <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 4 }}>
            EXACT PAYLOAD PREVIEW ({preview.endpoint} · {preview.model})
          </div>
          {preview.citations.length > 0 && (
            <div className="mono" style={{ fontSize: 10.5, color: 'var(--green)', marginBottom: 6 }}>
              Cited local notes: {preview.citations.map((c) => c.title).join(', ')}
            </div>
          )}
          <pre
            tabIndex={0}
            style={{
              whiteSpace: 'pre-wrap',
              fontSize: 11,
              backgroundColor: 'var(--bg)',
              padding: 8,
              border: '1px solid var(--hairline)',
              marginBottom: 8,
            }}
          >
            {preview.redactedPrompt}
          </pre>
          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%' }}
            onClick={() => void handleSendConfirmed()}
          >
            Confirm &amp; Send to {config.provider}
          </button>
        </div>
      )}

      {error && (
        <div className="guardrail warn-notice" role="alert">
          <span>{error}</span>
        </div>
      )}

      {output && (
        <div className="card-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span className="badge-amber">AI-GENERATED · VERIFY BEFORE SAVING</span>
            <select
              aria-label="Topic for AI draft card"
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
              style={{ fontSize: 11 }}
            >
              {topics.map((tp) => (
                <option key={tp.id} value={tp.id}>
                  {pickText(tp.title, lang)}
                </option>
              ))}
            </select>
          </div>
          <div style={{ fontSize: 13.5, marginBottom: 8 }}>{output}</div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              onSaveAiFlashcard(
                createAiDraftFlashcard({
                  examId,
                  topicId,
                  front: input.trim(),
                  back: output,
                  userVerified: true,
                })
              );
            }}
          >
            Save as Verified AI Flashcard
          </button>
        </div>
      )}
    </section>
  );
};
