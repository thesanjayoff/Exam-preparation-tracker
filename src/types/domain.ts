export type VerificationStatus = 'official_verified' | 'user_confirmed' | 'unverified';

export interface BilingualText {
  en: string;
  ta?: string;
}

export interface SourceRecord {
  sourceUrl: string;
  sourceTitle: string;
  conductingBody: string;
  retrievalDate: string; // ISO YYYY-MM-DD
  verificationStatus: VerificationStatus;
  notes?: string;
}

export interface ConflictRecord {
  id: string;
  field: string;
  officialClaim: string;
  secondaryClaim: string;
  secondarySourceName: string;
  resolvedTo: 'official';
  recordedDate: string;
}

export interface MarkingScheme {
  correctMarks: number;
  negativeMarks: number; // e.g. 0.3333 or 0.6667 or 0
  supportsPartialOrMSQ?: boolean;
  msqZeroNegative?: boolean;
  natZeroNegative?: boolean;
  qualifyingMinPercent?: number;
  statementFromOfficialSource: string;
  source: SourceRecord;
}

export interface ExamPaper {
  id: string;
  name: BilingualText;
  code?: string;
  numQuestions: number;
  totalMarks: number;
  durationMinutes: number;
  languages: string[];
  isQualifyingOnly: boolean;
  markingScheme: MarkingScheme;
}

export interface ExamStage {
  id: string;
  name: BilingualText;
  order: number;
  papers: ExamPaper[];
}

export interface KeyDateRecord {
  id: string;
  examId: string;
  cycleLabel: string;
  kind: 'notification' | 'application_start' | 'application_end' | 'exam_date' | 'answer_key' | 'result' | 'custom';
  title: BilingualText;
  date: string; // YYYY-MM-DD or 'PENDING'
  isPendingOfficialNotice?: boolean;
  confirmedFromOfficialNotice: boolean;
  source: SourceRecord;
}

export interface CutoffRecord {
  id: string;
  examId: string;
  year: number;
  stageName: string;
  category: string;
  cutoffMarks: number;
  maxMarks: number;
  source: SourceRecord;
}

export interface ExamDefinition {
  id: string;
  name: BilingualText;
  shortName: BilingualText;
  cycle: string;
  conductingBody: string;
  officialNotificationPortalUrl: string;
  source: SourceRecord;
  stages: ExamStage[];
  keyDates: KeyDateRecord[];
  cutoffs: CutoffRecord[];
  conflicts: ConflictRecord[];
}

export type SyllabusNodeLevel = 'paper' | 'unit' | 'topic' | 'subtopic';

export interface SyllabusNode {
  id: string; // Stable ID across versions where possible
  parentId: string | null;
  level: SyllabusNodeLevel;
  title: BilingualText;
  pageRef?: string;
  estimatedHours: number;
  questionWeightageHint?: number;
  isTamilNaduSpecific?: boolean;
  order: number;
}

export interface SyllabusVersion {
  id: string;
  examId: string;
  versionLabel: string;
  effectiveCycle: string;
  source: SourceRecord;
  nodes: SyllabusNode[];
  userReviewedBeforeSave: boolean;
  correctionsCount?: number;
}

export type TopicStatus = 'not_started' | 'studying' | 'studied_once' | 'revised' | 'mastered';

export interface ResourceLink {
  id: string;
  title: string;
  kind: 'book' | 'video' | 'pdf' | 'url';
  location: string;
}

export interface TopicProgress {
  topicId: string;
  status: TopicStatus;
  confidence: 1 | 2 | 3 | 4 | 5;
  estimatedHours: number;
  actualHours: number;
  lastStudiedAt?: string;
  lastRevisedAt?: string;
  nextRevisionDueAt?: string;
  revisionOverrideAt?: string;
  revisionIntervalDays: number;
  difficulty: 'easy' | 'medium' | 'hard';
  importance: 1 | 2 | 3 | 4 | 5;
  resources: ResourceLink[];
}

export interface StudySession {
  id: string;
  examId: string;
  topicId: string;
  date: string; // YYYY-MM-DD
  startedAt: string;
  plannedMinutes: number;
  actualMinutes: number;
  outcome: 'done' | 'partial' | 'skip';
  skipReason?: string;
  reflectionWell?: string;
  reflectionTomorrow?: string;
}

export type FsrsRating = 1 | 2 | 3 | 4; // Again=1, Hard=2, Good=3, Easy=4

export interface Flashcard {
  id: string;
  examId: string;
  topicId: string;
  front: string;
  back: string;
  isCloze?: boolean;
  imageUrl?: string;
  formula?: string;
  tags: string[];
  aiGenerated?: boolean;
  aiVerifiedByUser?: boolean;
  createdAt: string;
  // FSRS state
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  state: number; // 0=New,1=Learning,2=Review,3=Relearning
  learning_steps?: number;
  last_review?: string;
}

export interface ReviewLogRecord {
  id: string;
  cardId: string;
  topicId: string;
  rating: FsrsRating;
  state: number;
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reviewedAt: string;
}

export type ErrorReason =
  | 'concept_gap'
  | 'fact_not_remembered'
  | 'careless_mistake'
  | 'misread'
  | 'time_pressure'
  | 'guessed_wrongly'
  | 'trap_option'
  | 'unknown';

export type QuestionType = 'MCQ' | 'MSQ' | 'NAT';

export interface MockQuestionAttempt {
  questionNumber: number;
  sectionId: string;
  topicId?: string;
  questionType: QuestionType;
  userAnswer: string | null; // 'A'|'B'|'C'|'D'|'A,C'|'42.5'|null (skip)
  tentativeKeyAnswer: string | null;
  finalKeyAnswer?: string | null;
  challenged?: boolean;
  timeSeconds?: number;
  confidenceFlag?: 'sure' | 'fifty_fifty' | 'guess';
  difficultyBucket?: 'easy' | 'medium' | 'hard';
  marksCorrect?: number;
  marksNegative?: number;
}

export interface ErrorLogEntry {
  id: string;
  mockTestId: string;
  questionNumber: number;
  topicId?: string;
  reason: ErrorReason;
  correctionNote: string;
  createdAt: string;
  convertedToCardId?: string;
  convertedToRevisionTopicId?: string;
}

export interface MockTest {
  id: string;
  examId: string;
  paperId: string;
  title: string;
  sourceLabel: string;
  date: string;
  durationMinutes: number;
  keyStatus: 'tentative' | 'final';
  officialPaperUrl?: string;
  attempts: MockQuestionAttempt[];
  errorLogs: ErrorLogEntry[];
}

export interface CurrentAffairEntry {
  id: string;
  date: string;
  link: string;
  note: string; // User's own short note ONLY, never article text
  tags: string[]; // static GK, polity, economy, science, environment, tamil_nadu, international, etc.
  topicIds: string[];
  convertedToCardId?: string;
}

export interface PastPaperTag {
  id: string;
  examId: string;
  year: number;
  paperId: string;
  questionNumber: number;
  topicId: string;
  marks: number;
  officialPaperUrl: string;
  attribution?: string; // if imported from shared user tag pack
}

export interface StudyNote {
  id: string;
  examId: string;
  topicId: string;
  title: string;
  markdown: string;
  tags: string[];
  updatedAt: string;
  rereadReminderDays?: number;
  nextRereadAt?: string;
}

export interface PlannerConfig {
  examId: string;
  targetDate: string;
  weekdayHours: number;
  weekendHours: number;
  dailyHardCapHours: number;
  restDayOfWeek: number; // 0=Sun..6=Sat, -1=none
  maxContinuousMinutes: number;
  breakMinutes: number;
  longBreakMinutes: number;
  morningPreferredCategories: string[];
  exceptions: Array<{ date: string; reason: string; availableHours: number }>;
  desiredRetention: number;
  fsrsWeights?: number[];
}

export interface PlannedBlock {
  id: string;
  date: string;
  topicId?: string;
  title: BilingualText;
  kind: 'study' | 'revision' | 'mock' | 'current_affairs' | 'flashcards' | 'error_review' | 'buffer' | 'rest';
  minutes: number;
  reason: BilingualText;
  status: 'planned' | 'done' | 'partial' | 'skipped';
}

export interface WellbeingConfig {
  sleepReminderTime: string; // "22:30"
  breakIntervalMinutes: number;
  showEncouragement: boolean;
  lastCheckInMood?: 'calm' | 'steady' | 'tired' | 'overwhelmed';
  lastCheckInDate?: string;
}

export interface HelplineResource {
  id: string;
  name: BilingualText;
  number: string;
  availability: BilingualText;
  languages: string;
  sourceUrl: string;
  verifiedDate: string;
  notes: BilingualText;
}

export interface SoftDeleteItem {
  id: string;
  entityType: 'topic' | 'note' | 'flashcard' | 'mock' | 'ca' | 'pyq';
  payload: unknown;
  deletedAt: string;
  label: string;
}
