import { APP_CONFIG } from '../config/app';
import type {
  SourceRecord,
  SyllabusNode,
  SyllabusVersion,
} from '../types/domain';

export interface ExtractedPagePreview {
  pageNumber: number;
  rawText: string;
  needsOcrOrManualReview: boolean;
  warning?: string;
}

export interface ProposedSyllabusImport {
  pages: ExtractedPagePreview[];
  proposedNodes: SyllabusNode[];
  needsOcrPages: number[];
  extractionMs: number;
}

function sanitizeText(s: string): string {
  return s
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const HEADING_PAPER_RE =
  /^(Part\s+[A-Z0-9]+|Paper\s+[IVX0-9]+|பகுதி\s+[அ-ஔA-Z0-9]+|தாள்\s+[IVX0-9]+)\s*[:–-]?\s*(.+)$/i;
const HEADING_UNIT_RE =
  /^(Unit\s*[–-]?\s*[IVX0-9]+|Section\s+[0-9]+|Module\s+[0-9]+|அலகு\s*[–-]?\s*[IVX0-9]+)\s*[:–-]?\s*(.*)$/i;
const GATE_SUBSECTION_RE = /^([A-Z][A-Za-z0-9\s,&/()-]{3,55}):\s+(.+)$/;

/**
 * Parses extracted PDF page lines into a hierarchical paper -> unit -> topic tree.
 */
export function parseSyllabusLinesToTree(
  pages: Array<{ pageNumber: number; text: string }>
): SyllabusNode[] {
  const nodes: SyllabusNode[] = [];
  let currentPaperId: string | null = null;
  let currentUnitId: string | null = null;
  let order = 0;

  const pushNode = (
    parentId: string | null,
    level: SyllabusNode['level'],
    titleEn: string,
    pageRef: string,
    titleTa?: string
  ) => {
    order++;
    const cleanEn = sanitizeText(titleEn);
    if (!cleanEn || cleanEn.length < 2) return null;
    const isTamil = /[\u0B80-\u0BFF]/.test(cleanEn);
    const id = `imp-${level}-${order}`;
    nodes.push({
      id,
      parentId,
      level,
      title: isTamil ? { en: cleanEn, ta: cleanEn } : { en: cleanEn, ta: titleTa },
      pageRef,
      estimatedHours: level === 'paper' ? 40 : level === 'unit' ? 12 : 4,
      isTamilNaduSpecific: /tamil\s*nadu|தமிழ்|thirukkural|sangam/i.test(cleanEn),
      order,
    });
    return id;
  };

  for (const p of pages) {
    const pageRef = `p.${p.pageNumber}`;
    // Normalize inline Unit/Section markers onto newlines
    const normalized = p.text
      .replace(/\s+(Part\s+[A-Z]\s*:)/gi, '\n$1')
      .replace(/\s+(Unit\s+[IVX0-9]+\s*:)/gi, '\n$1')
      .replace(/\s+(Section\s+[0-9]+\s*:)/gi, '\n$1')
      .replace(/\s+(அலகு\s+[IVX0-9]+\s*:)/gi, '\n$1')
      .replace(/\s+(பகுதி\s+[அ-ஔA-Z]\s*:)/gi, '\n$1');

    const lines = normalized
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      if (/^Page\s+\d+\s+of\s+\d+$/i.test(line)) continue;

      const paperMatch = line.match(HEADING_PAPER_RE);
      if (paperMatch) {
        currentPaperId = pushNode(null, 'paper', `${paperMatch[1]}: ${paperMatch[2]}`, pageRef);
        currentUnitId = null;
        continue;
      }

      const unitMatch = line.match(HEADING_UNIT_RE);
      if (unitMatch) {
        const heading = unitMatch[2] ? `${unitMatch[1]}: ${unitMatch[2]}` : unitMatch[1];
        currentUnitId = pushNode(currentPaperId, 'unit', heading, pageRef);
        continue;
      }

      const subMatch = line.match(GATE_SUBSECTION_RE);
      if (subMatch && currentUnitId) {
        const topicId = pushNode(currentUnitId, 'topic', subMatch[1], pageRef);
        const subItems = subMatch[2]
          .split(/[;.]/)
          .map((s) => s.trim())
          .filter((s) => s.length >= 4 && s.length <= 120)
          .slice(0, 6);
        for (const sub of subItems) {
          pushNode(topicId, 'subtopic', sub, pageRef);
        }
        continue;
      }

      // Split dash/semicolon topic clusters when under a unit
      if (currentUnitId && line.length > 20) {
        const chunks = line
          .split(/\s+-\s+|;\s+/)
          .map((c) => c.trim())
          .filter((c) => c.length >= 5 && c.length <= 140)
          .slice(0, 8);
        for (const chunk of chunks) {
          pushNode(currentUnitId, 'topic', chunk, pageRef);
        }
      }
    }
  }

  return nodes;
}

/**
 * Sandboxed PDF syllabus extractor using pdfjs-dist with size/timeout caps
 * and explicit scanned/garbled-font page detection.
 */
export async function extractSyllabusFromPdfBytes(
  bytes: Uint8Array,
  ocrHook?: (pageNumber: number) => Promise<string>
): Promise<ProposedSyllabusImport> {
  if (bytes.byteLength > APP_CONFIG.maxImportFileBytes) {
    throw new Error('PDF exceeds 15 MB sandbox safety limit.');
  }

  const startedAt = Date.now();
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: bytes, verbosity: 0 }).promise;

  const pages: ExtractedPagePreview[] = [];
  const needsOcrPages: number[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    if (Date.now() - startedAt > APP_CONFIG.maxImportParseMs) {
      throw new Error('PDF parsing exceeded safety timeout.');
    }

    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    let text = tc.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Detect scanned image-only pages or legacy Tamil non-Unicode font encodings (many replacement/isolated glyphs)
    const isEmptyScan = text.length < 25;
    const hasGarbledEncoding = /[\uFFFD]|(?:\s[a-zA-Z]\s){5,}/.test(text);
    let warning: string | undefined;
    let needsOcr = false;

    if (isEmptyScan || hasGarbledEncoding) {
      needsOcr = true;
      needsOcrPages.push(i);
      warning = isEmptyScan
        ? 'Scanned or image-only page detected — OCR or manual review needed.'
        : 'Legacy font encoding / spacing artifacts detected — review carefully.';

      if (ocrHook) {
        const ocrText = await ocrHook(i);
        if (ocrText.trim()) {
          text = ocrText.trim();
        }
      }
    }

    pages.push({
      pageNumber: i,
      rawText: text,
      needsOcrOrManualReview: needsOcr,
      warning,
    });
  }

  const proposedNodes = parseSyllabusLinesToTree(
    pages.map((p) => ({ pageNumber: p.pageNumber, text: p.rawText }))
  );

  return {
    pages,
    proposedNodes,
    needsOcrPages,
    extractionMs: Date.now() - startedAt,
  };
}

/**
 * Never saves an unreviewed import as official_verified.
 * Records the user's review confirmation and number of manual corrections.
 */
export function buildReviewedSyllabusVersion(params: {
  examId: string;
  versionLabel: string;
  effectiveCycle: string;
  nodes: SyllabusNode[];
  source: SourceRecord;
  userReviewed: boolean;
  correctionsCount: number;
}): SyllabusVersion {
  if (!params.userReviewed && params.source.verificationStatus === 'official_verified') {
    throw new Error('Unreviewed import cannot be marked as official_verified.');
  }
  return {
    id: `syl-imp-${Date.now()}`,
    examId: params.examId,
    versionLabel: sanitizeText(params.versionLabel) || 'Imported Syllabus',
    effectiveCycle: sanitizeText(params.effectiveCycle) || 'Current',
    nodes: params.nodes,
    userReviewedBeforeSave: params.userReviewed,
    correctionsCount: params.correctionsCount,
    source: {
      ...params.source,
      verificationStatus: params.userReviewed
        ? params.source.verificationStatus
        : 'unverified',
    },
  };
}

export function parseSyllabusJsonSafely(jsonText: string): SyllabusVersion {
  if (jsonText.length > APP_CONFIG.maxImportFileBytes) {
    throw new Error('JSON file exceeds size limit.');
  }
  const parsed = JSON.parse(jsonText) as Partial<SyllabusVersion>;
  if (!parsed || !Array.isArray(parsed.nodes) || !parsed.examId) {
    throw new Error('Invalid syllabus JSON structure.');
  }
  return {
    id: sanitizeText(parsed.id ?? `syl-json-${Date.now()}`),
    examId: sanitizeText(parsed.examId),
    versionLabel: sanitizeText(parsed.versionLabel ?? 'Imported JSON'),
    effectiveCycle: sanitizeText(parsed.effectiveCycle ?? 'Unknown'),
    userReviewedBeforeSave: Boolean(parsed.userReviewedBeforeSave),
    source: {
      sourceUrl: parsed.source?.sourceUrl ?? 'https://example.invalid/unverified',
      sourceTitle: sanitizeText(parsed.source?.sourceTitle ?? 'Imported JSON'),
      conductingBody: sanitizeText(parsed.source?.conductingBody ?? 'User Import'),
      retrievalDate: parsed.source?.retrievalDate ?? new Date().toISOString().slice(0, 10),
      verificationStatus: parsed.userReviewedBeforeSave
        ? (parsed.source?.verificationStatus ?? 'user_confirmed')
        : 'unverified',
    },
    nodes: parsed.nodes.map((n, idx) => ({
      id: sanitizeText(n.id ?? `node-${idx}`),
      parentId: n.parentId ? sanitizeText(n.parentId) : null,
      level: n.level ?? 'topic',
      title: {
        en: sanitizeText(n.title?.en ?? 'Untitled'),
        ta: n.title?.ta ? sanitizeText(n.title.ta) : undefined,
      },
      pageRef: n.pageRef ? sanitizeText(n.pageRef) : undefined,
      estimatedHours: Number(n.estimatedHours) || 4,
      order: Number(n.order) || idx + 1,
    })),
  };
}
