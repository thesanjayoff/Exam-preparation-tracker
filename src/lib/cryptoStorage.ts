import { openDB, type IDBPDatabase } from 'idb';
import type {
  CurrentAffairEntry,
  Flashcard,
  KeyDateRecord,
  MockTest,
  PastPaperTag,
  PlannedBlock,
  PlannerConfig,
  ReviewLogRecord,
  SoftDeleteItem,
  StudyNote,
  StudySession,
  SyllabusVersion,
  TopicProgress,
  WellbeingConfig,
} from '../types/domain';

export interface AppVaultState {
  version: number;
  updatedAt: string;
  lastBackupAt?: string;
  activeExamId: string;
  customSyllabi: Record<string, SyllabusVersion>;
  customKeyDates: KeyDateRecord[];
  progressMap: Record<string, TopicProgress>;
  sessions: StudySession[];
  flashcards: Flashcard[];
  reviewLogs: ReviewLogRecord[];
  mocks: MockTest[];
  currentAffairs: CurrentAffairEntry[];
  pastPaperTags: PastPaperTag[];
  notes: StudyNote[];
  plannerConfig: PlannerConfig;
  plannedBlocks: PlannedBlock[];
  wellbeing: WellbeingConfig;
  trash: SoftDeleteItem[];
  editHistory: Array<{ entity: string; id: string; editedAt: string }>;
}

const DB_NAME = 'thervu-vault-db';
const STORE_NAME = 'encrypted_state';
const RECORD_KEY = 'primary_vault';
const DEVICE_SECRET_KEY = 'thervu_device_key_material';

export const DPDP_PRIVACY_NOTICE = {
  en: [
    'Local-First Storage: Your study sessions, mock test responses, error logs, flashcards, and notes are stored strictly on your device in an AES-GCM-256 encrypted local vault.',
    'Zero Default Network Calls: In default offline mode, Thervu sends zero analytics, zero telemetry, and zero personal data to any server.',
    'Optional Features: AI assistance, Bhashini/Sarvam TTS, and E2EE sync are off by default. When enabled, you see the exact redacted payload before it leaves your device.',
    'Your Rights (India DPDP Act): You have full control to inspect, export (JSON/CSV/Anki/ICS), correct, or permanently delete all your data with one tap.',
  ],
  ta: [
    'உள்ளூர் சேமிப்பு: உங்கள் படிப்பு நேரம், மாதிரித் தேர்வு விடைகள், பிழைப் பதிவுகள் மற்றும் குறிப்புகள் உங்கள் சாதனத்தில் AES-GCM-256 குறியாக்கத்துடன் மட்டுமே சேமிக்கப்படும்.',
    'இயல்பாக இணையப் பரிமாற்றம் இல்லை: எந்த மூன்றாம் தரப்பு கண்காணிப்பும் இல்லை; உங்கள் தரவு விற்கப்படாது.',
    'விருப்ப வசதிகள்: AI உதவியாளர், தமிழ் ஒலி மற்றும் E2EE ஒத்திசைவு இயல்பாக அணைக்கப்பட்டுள்ளன. இயக்கும்போது அனுப்பப்படும் தரவு முன்பே காட்டப்படும்.',
    'உங்கள் உரிமைகள் (இந்திய DPDP சட்டம்): உங்கள் தரவை எப்போது வேண்டுமானாலும் ஏற்றுமதி செய்யலாம் அல்லது முழுமையாக அழிக்கலாம்.',
  ],
};

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 100000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptPayload(
  plaintextJson: string,
  passphrase: string
): Promise<{ ciphertextB64: string; ivB64: string; saltB64: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt);
  const encoded = new TextEncoder().encode(plaintextJson);
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    encoded
  );
  return {
    ciphertextB64: toBase64(new Uint8Array(encrypted)),
    ivB64: toBase64(iv),
    saltB64: toBase64(salt),
  };
}

export async function decryptPayload(
  bundle: { ciphertextB64: string; ivB64: string; saltB64: string },
  passphrase: string
): Promise<string> {
  const salt = fromBase64(bundle.saltB64);
  const iv = fromBase64(bundle.ivB64);
  const ciphertext = fromBase64(bundle.ciphertextB64);
  const key = await deriveAesKey(passphrase, salt);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );
  return new TextDecoder().decode(decrypted);
}

export function getOrCreateDevicePassphrase(): string {
  if (typeof localStorage === 'undefined') return 'thervu-test-device-key';
  let key = localStorage.getItem(DEVICE_SECRET_KEY);
  if (!key) {
    const rnd = crypto.getRandomValues(new Uint8Array(24));
    key = toBase64(rnd);
    localStorage.setItem(DEVICE_SECRET_KEY, key);
  }
  return key;
}

async function getDb(): Promise<IDBPDatabase> {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    },
  });
}

export async function saveEncryptedVault(
  state: AppVaultState,
  passphrase = getOrCreateDevicePassphrase()
): Promise<void> {
  const db = await getDb();
  const payload = await encryptPayload(JSON.stringify(state), passphrase);
  await db.put(STORE_NAME, { ...payload, lockedWithCustomPin: passphrase !== getOrCreateDevicePassphrase() }, RECORD_KEY);
}

export async function loadEncryptedVault(
  passphrase = getOrCreateDevicePassphrase()
): Promise<AppVaultState | null> {
  const db = await getDb();
  const record = (await db.get(STORE_NAME, RECORD_KEY)) as
    | { ciphertextB64: string; ivB64: string; saltB64: string }
    | undefined;
  if (!record) return null;
  const json = await decryptPayload(record, passphrase);
  return JSON.parse(json) as AppVaultState;
}

export async function hasLockedVault(): Promise<boolean> {
  const db = await getDb();
  const record = (await db.get(STORE_NAME, RECORD_KEY)) as
    | { lockedWithCustomPin?: boolean }
    | undefined;
  return Boolean(record?.lockedWithCustomPin);
}

export async function deleteAllLocalData(): Promise<void> {
  const db = await getDb();
  await db.clear(STORE_NAME);
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(DEVICE_SECRET_KEY);
    localStorage.removeItem('thervu_lang');
  }
}

export function restoreFromBackupJson(jsonText: string): AppVaultState {
  const parsed = JSON.parse(jsonText) as Partial<AppVaultState>;
  if (!parsed || typeof parsed !== 'object' || !parsed.activeExamId || !Array.isArray(parsed.sessions)) {
    throw new Error('Invalid Thervu backup JSON file.');
  }
  return parsed as AppVaultState;
}

export function exportSessionsToCsv(sessions: StudySession[]): string {
  const lines = ['id,date,topicId,plannedMinutes,actualMinutes,outcome,skipReason'];
  for (const s of sessions) {
    lines.push(
      [s.id, s.date, s.topicId, s.plannedMinutes, s.actualMinutes, s.outcome, s.skipReason ?? ''].join(',')
    );
  }
  return lines.join('\n');
}

/**
 * E2EE conflict-safe sync merge:
 * - Append-only logs (sessions, reviewLogs, mocks) are unioned by ID without loss.
 * - Mutable entities (notes, progressMap) use Last-Writer-Wins with editHistory recorded.
 */
export function mergeVaultStatesForSync(
  local: AppVaultState,
  remote: AppVaultState
): AppVaultState {
  const unionById = <T extends { id: string }>(a: T[], b: T[]): T[] => {
    const map = new Map<string, T>();
    for (const item of a) map.set(item.id, item);
    for (const item of b) {
      if (!map.has(item.id)) map.set(item.id, item);
    }
    return Array.from(map.values());
  };

  const mergedNotesMap = new Map<string, StudyNote>();
  const editHistory = [...local.editHistory];

  for (const n of local.notes) mergedNotesMap.set(n.id, n);
  for (const rn of remote.notes) {
    const ln = mergedNotesMap.get(rn.id);
    if (!ln || rn.updatedAt > ln.updatedAt) {
      if (ln) editHistory.push({ entity: 'note', id: rn.id, editedAt: rn.updatedAt });
      mergedNotesMap.set(rn.id, rn);
    }
  }

  const mergedProgress: Record<string, TopicProgress> = { ...local.progressMap };
  for (const [tid, rProg] of Object.entries(remote.progressMap)) {
    const lProg = mergedProgress[tid];
    if (!lProg) {
      mergedProgress[tid] = rProg;
    } else {
      const lTime = lProg.lastRevisedAt ?? lProg.lastStudiedAt ?? '';
      const rTime = rProg.lastRevisedAt ?? rProg.lastStudiedAt ?? '';
      if (rTime > lTime) {
        mergedProgress[tid] = rProg;
        editHistory.push({ entity: 'progress', id: tid, editedAt: rTime });
      }
    }
  }

  return {
    ...local,
    updatedAt: new Date().toISOString(),
    sessions: unionById(local.sessions, remote.sessions),
    reviewLogs: unionById(local.reviewLogs, remote.reviewLogs),
    mocks: unionById(local.mocks, remote.mocks),
    flashcards: unionById(local.flashcards, remote.flashcards),
    currentAffairs: unionById(local.currentAffairs, remote.currentAffairs),
    pastPaperTags: unionById(local.pastPaperTags, remote.pastPaperTags),
    notes: Array.from(mergedNotesMap.values()),
    progressMap: mergedProgress,
    editHistory,
  };
}
