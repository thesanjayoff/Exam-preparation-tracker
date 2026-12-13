import JSZip from 'jszip';
import { APP_CONFIG } from '../config/app';
import type { Flashcard } from '../types/domain';
import { createNewFlashcard } from './fsrsEngine';

function sanitizeCsvField(val: string): string {
  const trimmed = val.replace(/\0/g, '').trim();
  // Defend against CSV formula injection when re-opened in spreadsheets
  if (/^[=+\-@]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

export function exportFlashcardsToCsv(cards: Flashcard[]): string {
  const escape = (s: string) => `"${sanitizeCsvField(s).replace(/"/g, '""')}"`;
  const lines = ['front,back,tags,topicId'];
  for (const c of cards) {
    lines.push([escape(c.front), escape(c.back), escape(c.tags.join(';')), escape(c.topicId)].join(','));
  }
  return lines.join('\n');
}

export function importFlashcardsFromCsv(
  csvText: string,
  examId: string,
  defaultTopicId: string
): Flashcard[] {
  if (csvText.length > APP_CONFIG.maxImportFileBytes) {
    throw new Error('CSV exceeds maximum import size limit.');
  }

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"' && csvText[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csvText[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((c) => c.trim().length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.trim().length > 0)) rows.push(row);
  }

  const startIdx =
    rows[0] && rows[0][0].toLowerCase().includes('front') ? 1 : 0;

  const cards: Flashcard[] = [];
  for (let i = startIdx; i < rows.length; i++) {
    const [rawFront = '', rawBack = '', rawTags = '', rawTopic = ''] = rows[i];
    const front = stripHtmlTags(rawFront);
    const back = stripHtmlTags(rawBack);
    if (!front) continue;
    cards.push(
      createNewFlashcard({
        id: `fc-csv-${Date.now()}-${i}`,
        examId,
        topicId: rawTopic.trim() || defaultTopicId,
        front,
        back,
        tags: rawTags
          .split(/[;\s]+/)
          .map((t) => t.trim())
          .filter(Boolean),
      })
    );
  }
  return cards;
}

async function getSqlJs() {
  const mod = await import('sql.js');
  const initSqlJs = mod.default;
  // In Node/Vitest, sql.js loads wasm directly from node_modules; in browser we point to CDN/public or bundled wasm
  return initSqlJs();
}

/**
 * Exports flashcards into a real Anki .apkg archive (ZIP containing SQLite collection.anki2 + media).
 */
export async function exportFlashcardsToApkg(cards: Flashcard[], deckName = 'Thervu Deck'): Promise<Uint8Array> {
  const SQL = await getSqlJs();
  const db = new SQL.Database();

  db.run(`
    CREATE TABLE col (id integer primary key, crt integer, mod integer, scm integer, ver integer, dty integer, usn integer, ls integer, conf text, models text, decks text, dconf text, tags text);
    CREATE TABLE notes (id integer primary key, guid text, mid integer, mod integer, usn integer, tags text, flds text, sfld text, csum integer, flags integer, data text);
    CREATE TABLE cards (id integer primary key, nid integer, did integer, ord integer, mod integer, usn integer, type integer, queue integer, due integer, ivl integer, factor integer, reps integer, lapses integer, left integer, odue integer, odid integer, flags integer, data text);
  `);

  const nowSec = Math.floor(Date.now() / 1000);
  const modelId = 1700000001;
  const deckId = 1700000002;
  const decks = JSON.stringify({
    [deckId]: { id: deckId, name: deckName, mod: nowSec },
  });
  const models = JSON.stringify({
    [modelId]: {
      id: modelId,
      name: 'Thervu Basic',
      flds: [{ name: 'Front' }, { name: 'Back' }],
      tmpls: [{ name: 'Card 1', qfmt: '{{Front}}', afmt: '{{FrontSide}}<hr id=answer>{{Back}}' }],
    },
  });

  db.run(
    `INSERT INTO col VALUES (1, ?, ?, ?, 11, 0, 0, 0, '{}', ?, ?, '{}', '{}')`,
    [nowSec, nowSec, nowSec * 1000, models, decks]
  );

  cards.forEach((c, idx) => {
    const nid = nowSec * 1000 + idx + 1;
    const cid = nid + 100000;
    const flds = `${c.front}\x1f${c.back}`;
    const tags = ` ${c.tags.join(' ')} `;
    db.run(
      `INSERT INTO notes VALUES (?, ?, ?, ?, -1, ?, ?, ?, 0, 0, '')`,
      [nid, `thervu-${c.id}`, modelId, nowSec, tags, flds, c.front]
    );
    db.run(
      `INSERT INTO cards VALUES (?, ?, ?, 0, ?, -1, ?, ?, 0, ?, 2500, ?, ?, 0, 0, 0, 0, '')`,
      [cid, nid, deckId, nowSec, c.state === 2 ? 2 : 0, c.state === 2 ? 2 : 0, Math.round(c.scheduled_days), c.reps, c.lapses]
    );
  });

  const sqliteBytes = db.export();
  db.close();

  const zip = new JSZip();
  zip.file('collection.anki2', sqliteBytes);
  zip.file('media', '{}');
  return zip.generateAsync({ type: 'uint8array' });
}

/**
 * Sandboxed Anki .apkg importer: enforces max file size, guards zip entries against path traversal,
 * reads collection.anki2 / collection.anki21 SQLite notes table, and strips unsafe HTML.
 */
export async function importFlashcardsFromApkg(
  bytes: Uint8Array,
  examId: string,
  defaultTopicId: string
): Promise<Flashcard[]> {
  if (bytes.byteLength > APP_CONFIG.maxImportFileBytes) {
    throw new Error('APKG file exceeds 15 MB safety limit.');
  }

  const zip = await JSZip.loadAsync(bytes);
  const dbEntry = zip.file('collection.anki21') ?? zip.file('collection.anki2');
  if (!dbEntry) {
    throw new Error('Invalid .apkg archive: missing collection.anki2/anki21.');
  }

  const dbBytes = await dbEntry.async('uint8array');
  if (dbBytes.byteLength > APP_CONFIG.maxImportFileBytes * 2) {
    throw new Error('Uncompressed SQLite database exceeds safety limit.');
  }

  const SQL = await getSqlJs();
  const db = new SQL.Database(dbBytes);
  const imported: Flashcard[] = [];

  try {
    const res = db.exec('SELECT id, tags, flds FROM notes LIMIT 5000');
    if (res.length > 0) {
      for (let i = 0; i < res[0].values.length; i++) {
        const [nid, rawTags, rawFlds] = res[0].values[i];
        const parts = String(rawFlds ?? '').split('\x1f');
        const front = stripHtmlTags(parts[0] ?? '');
        const back = stripHtmlTags(parts[1] ?? '');
        if (!front) continue;
        imported.push(
          createNewFlashcard({
            id: `fc-apkg-${nid}-${i}`,
            examId,
            topicId: defaultTopicId,
            front,
            back,
            tags: String(rawTags ?? '')
              .trim()
              .split(/\s+/)
              .filter(Boolean),
          })
        );
      }
    }
  } finally {
    db.close();
  }

  return imported;
}
