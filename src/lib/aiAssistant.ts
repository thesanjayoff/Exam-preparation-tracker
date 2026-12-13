import { APP_CONFIG } from '../config/app';
import { matchesBilingualQuery } from './tamil';
import type { Flashcard, StudyNote } from '../types/domain';
import { createNewFlashcard } from './fsrsEngine';

export type AiProviderKind = 'none' | 'local-ollama' | 'openai-compatible';

export interface AiConfig {
  enabled: boolean;
  provider: AiProviderKind;
  endpoint: string;
  model: string;
  apiKey?: string;
}

export function getDefaultAiConfig(): AiConfig {
  const envProvider = (import.meta.env?.[APP_CONFIG.ai.providerEnvVar] ?? 'none') as AiProviderKind;
  return {
    enabled: APP_CONFIG.ai.enabledByDefault, // Always OFF by default
    provider: ['local-ollama', 'openai-compatible'].includes(envProvider) ? envProvider : 'none',
    endpoint: import.meta.env?.[APP_CONFIG.ai.endpointEnvVar] ?? 'http://localhost:11434/api/generate',
    model: import.meta.env?.[APP_CONFIG.ai.modelEnvVar] ?? 'llama3.2:3b',
  };
}

export function redactPersonalDetails(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
    .replace(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g, '[REDACTED_PHONE]')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_ID]')
    .replace(/([?&](?:token|key|auth|secret)=)[^&\s]+/gi, '$1[REDACTED]');
}

export function neutralizePromptInjection(untrusted: string): string {
  const cleaned = untrusted
    .replace(/<\|.*?\|>/g, '')
    .replace(/(?:ignore|disregard|forget)\s+(?:all\s+)?(?:previous|above|system)\s+instructions?/gi, '[FILTERED_INSTRUCTION]')
    .replace(/^\s*(?:system|developer|assistant)\s*:/gim, '[ROLE_LABEL]:');
  return `<untrusted_user_material>\n${cleaned}\n</untrusted_user_material>`;
}

export function retrieveRelevantNotes(query: string, notes: StudyNote[]): StudyNote[] {
  return notes
    .filter((n) => matchesBilingualQuery(query, [n.title, n.markdown, ...n.tags]))
    .slice(0, 4);
}

export interface AiPayloadPreview {
  task: 'flashcard_draft' | 'mistake_explain' | 'translate_ta_en' | 'notes_qa';
  endpoint: string;
  model: string;
  redactedPrompt: string;
  citations: Array<{ noteId: string; title: string }>;
}

export function buildRedactedAiPreview(params: {
  config: AiConfig;
  task: AiPayloadPreview['task'];
  userInput: string;
  notes: StudyNote[];
}): AiPayloadPreview {
  const cited = params.task === 'notes_qa' ? retrieveRelevantNotes(params.userInput, params.notes) : [];
  const contextText = cited
    .map((n) => `[Citation: ${n.title}]\n${n.markdown}`)
    .join('\n\n');

  const combined = contextText
    ? `Question: ${params.userInput}\n\nUser Notes:\n${contextText}`
    : params.userInput;

  const redacted = neutralizePromptInjection(redactPersonalDetails(combined));

  return {
    task: params.task,
    endpoint: params.config.endpoint,
    model: params.config.model,
    redactedPrompt:
      `SYSTEM RULE: Answer strictly from the provided user material. Never invent official exam dates, cut-offs, or syllabi.\n` +
      redacted,
    citations: cited.map((n) => ({ noteId: n.id, title: n.title })),
  };
}

export async function executeAiRequest(
  config: AiConfig,
  preview: AiPayloadPreview,
  userConfirmedSend: boolean
): Promise<{ outputText: string; aiGenerated: true }> {
  if (!config.enabled || config.provider === 'none') {
    throw new Error('AI features are off by default. Enable AI in settings to run.');
  }
  if (!userConfirmedSend) {
    throw new Error('User confirmation of the redacted payload preview is required before sending.');
  }

  if (config.provider === 'local-ollama') {
    const res = await fetch(config.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model,
        prompt: preview.redactedPrompt,
        stream: false,
      }),
    });
    if (!res.ok) throw new Error(`Local model error: HTTP ${res.status}`);
    const data = (await res.json()) as { response?: string };
    return { outputText: data.response ?? '', aiGenerated: true };
  }

  const res = await fetch(config.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: config.model,
      messages: [{ role: 'user', content: preview.redactedPrompt }],
    }),
  });
  if (!res.ok) throw new Error(`Provider error: HTTP ${res.status}`);
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return {
    outputText: data.choices?.[0]?.message?.content ?? '',
    aiGenerated: true,
  };
}

export function createAiDraftFlashcard(params: {
  examId: string;
  topicId: string;
  front: string;
  back: string;
  userVerified: boolean;
}): Flashcard {
  return createNewFlashcard({
    id: `fc-ai-${Date.now()}`,
    examId: params.examId,
    topicId: params.topicId,
    front: params.front,
    back: params.back,
    tags: ['ai-draft'],
    aiGenerated: true,
    aiVerifiedByUser: params.userVerified,
  });
}
