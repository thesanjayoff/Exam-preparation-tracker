import type {
  ConflictRecord,
  ExamDefinition,
  SourceRecord,
  SyllabusVersion,
} from '../types/domain';

export interface ValidationIssue {
  recordPath: string;
  message: string;
  severity: 'error' | 'warning';
}

export function isValidSourceRecord(source: SourceRecord | undefined): boolean {
  if (!source) return false;
  if (!source.sourceUrl || !/^https?:\/\//i.test(source.sourceUrl)) return false;
  if (!source.retrievalDate || !/^\d{4}-\d{2}-\d{2}$/.test(source.retrievalDate)) return false;
  if (!source.conductingBody || source.conductingBody.trim().length === 0) return false;
  return ['official_verified', 'user_confirmed', 'unverified'].includes(source.verificationStatus);
}

/**
 * Automated integrity audit ensuring every exam date, syllabus, pattern, marking scheme,
 * and cut-off stores a source URL, retrieval date, and verification status.
 */
export function auditExamIntegrity(
  exam: ExamDefinition,
  syllabus?: SyllabusVersion
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!isValidSourceRecord(exam.source)) {
    issues.push({
      recordPath: `exam.${exam.id}.source`,
      message: 'Exam definition lacks valid sourceUrl, retrievalDate, or verificationStatus.',
      severity: 'error',
    });
  }

  for (const stage of exam.stages) {
    for (const paper of stage.papers) {
      if (!isValidSourceRecord(paper.markingScheme.source)) {
        issues.push({
          recordPath: `exam.${exam.id}.stage.${stage.id}.paper.${paper.id}.markingScheme`,
          message: `Paper ${paper.name.en} marking scheme is missing an official source or retrieval date.`,
          severity: 'error',
        });
      }
      if (!paper.markingScheme.statementFromOfficialSource?.trim()) {
        issues.push({
          recordPath: `exam.${exam.id}.paper.${paper.id}.statement`,
          message: `Paper ${paper.name.en} must state negative marking explicitly from official source.`,
          severity: 'error',
        });
      }
    }
  }

  for (const kd of exam.keyDates) {
    if (!isValidSourceRecord(kd.source)) {
      issues.push({
        recordPath: `exam.${exam.id}.keyDate.${kd.id}`,
        message: `Key date "${kd.title.en}" is missing source metadata.`,
        severity: 'error',
      });
    }
  }

  for (const cutoff of exam.cutoffs) {
    if (!isValidSourceRecord(cutoff.source)) {
      issues.push({
        recordPath: `exam.${exam.id}.cutoff.${cutoff.id}`,
        message: `Cutoff ${cutoff.year} (${cutoff.category}) lacks source metadata.`,
        severity: 'error',
      });
    }
  }

  if (syllabus) {
    if (!isValidSourceRecord(syllabus.source)) {
      issues.push({
        recordPath: `syllabus.${syllabus.id}.source`,
        message: 'Syllabus version is missing source URL or retrieval date.',
        severity: 'error',
      });
    }
    if (syllabus.source.verificationStatus === 'official_verified' && !syllabus.userReviewedBeforeSave) {
      issues.push({
        recordPath: `syllabus.${syllabus.id}.review`,
        message: 'Unreviewed syllabus import cannot be saved as official_verified.',
        severity: 'error',
      });
    }
  }

  return issues;
}

/**
 * When a secondary source disagrees with the official notification, official notification ALWAYS wins
 * and a ConflictRecord is produced for transparent display.
 */
export function resolveSourceConflict(params: {
  field: string;
  officialValue: string;
  officialSourceUrl: string;
  secondaryValue: string;
  secondarySourceName: string;
  recordedDate: string;
}): { winningValue: string; conflict: ConflictRecord | null } {
  const normOfficial = params.officialValue.trim().toLowerCase();
  const normSecondary = params.secondaryValue.trim().toLowerCase();

  if (normOfficial === normSecondary) {
    return { winningValue: params.officialValue, conflict: null };
  }

  return {
    winningValue: params.officialValue,
    conflict: {
      id: `conflict-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      field: params.field,
      officialClaim: `${params.officialValue} (${params.officialSourceUrl})`,
      secondaryClaim: params.secondaryValue,
      secondarySourceName: params.secondarySourceName,
      resolvedTo: 'official',
      recordedDate: params.recordedDate,
    },
  };
}
