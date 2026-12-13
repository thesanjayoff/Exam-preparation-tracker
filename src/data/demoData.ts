import type {
  CurrentAffairEntry,
  Flashcard,
  MockTest,
  PastPaperTag,
  PlannedBlock,
  PlannerConfig,
  ReviewLogRecord,
  StudyNote,
  StudySession,
  TopicProgress,
  WellbeingConfig,
} from '../types/domain';
import { OFFICIAL_SYLLABI } from './officialExams';

function isoDaysAgo(days: number): string {
  const d = new Date(Date.now() - days * 86400000);
  return d.toISOString().slice(0, 10);
}

function isoDaysFromNow(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  return d.toISOString().slice(0, 10);
}

export interface DemoDataset {
  activeExamId: string;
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
}

export function createDemoDataset(): DemoDataset {
  const g4Nodes = OFFICIAL_SYLLABI['tnpsc-group-4'].nodes;
  const progressMap: Record<string, TopicProgress> = {};

  const sampleStatuses: Record<string, Partial<TopicProgress>> = {
    'g4-pa-u1-t1': { status: 'studying', confidence: 2, actualHours: 3.0, lastStudiedAt: isoDaysAgo(16), revisionIntervalDays: 4, difficulty: 'hard', importance: 4 },
    'g4-pa-u1-t2': { status: 'not_started', confidence: 1, actualHours: 0, revisionIntervalDays: 2, difficulty: 'medium', importance: 3 },
    'g4-pa-u2-t1': { status: 'studied_once', confidence: 3, actualHours: 3.5, lastStudiedAt: isoDaysAgo(9), revisionIntervalDays: 5, difficulty: 'medium', importance: 3 },
    'g4-pa-u3-t1': { status: 'studied_once', confidence: 2, actualHours: 5.0, lastStudiedAt: isoDaysAgo(21), revisionIntervalDays: 7, difficulty: 'hard', importance: 4 },
    'g4-pa-u3-t2': { status: 'revised', confidence: 4, actualHours: 7.5, lastStudiedAt: isoDaysAgo(6), lastRevisedAt: isoDaysAgo(6), revisionIntervalDays: 12, difficulty: 'medium', importance: 5 },
    'g4-pa-u4-t1': { status: 'revised', confidence: 4, actualHours: 7.0, lastStudiedAt: isoDaysAgo(3), lastRevisedAt: isoDaysAgo(3), revisionIntervalDays: 10, difficulty: 'easy', importance: 5 },
    'g4-pa-u4-t2': { status: 'studying', confidence: 3, actualHours: 4.5, lastStudiedAt: isoDaysAgo(2), revisionIntervalDays: 4, difficulty: 'medium', importance: 5 },
    'g4-pa-u5-t1': { status: 'studied_once', confidence: 3, actualHours: 5.5, lastStudiedAt: isoDaysAgo(11), revisionIntervalDays: 6, difficulty: 'medium', importance: 5 },
    'g4-pa-u5-t2': { status: 'revised', confidence: 4, actualHours: 6.5, lastStudiedAt: isoDaysAgo(4), lastRevisedAt: isoDaysAgo(4), revisionIntervalDays: 10, difficulty: 'easy', importance: 5 },
    'g4-pa-u6-t1': { status: 'mastered', confidence: 5, actualHours: 8.0, lastStudiedAt: isoDaysAgo(5), lastRevisedAt: isoDaysAgo(5), revisionIntervalDays: 21, difficulty: 'easy', importance: 5 },
    'g4-pa-u6-t2': { status: 'revised', confidence: 4, actualHours: 6.0, lastStudiedAt: isoDaysAgo(7), lastRevisedAt: isoDaysAgo(7), revisionIntervalDays: 14, difficulty: 'medium', importance: 5 },
    'g4-pb-u1-t1': { status: 'revised', confidence: 4, actualHours: 7.5, lastStudiedAt: isoDaysAgo(2), lastRevisedAt: isoDaysAgo(2), revisionIntervalDays: 10, difficulty: 'medium', importance: 5 },
    'g4-pb-u1-t2': { status: 'studying', confidence: 2, actualHours: 3.0, lastStudiedAt: isoDaysAgo(8), revisionIntervalDays: 4, difficulty: 'hard', importance: 4 },
    'g4-pb-u2-t1': { status: 'studied_once', confidence: 3, actualHours: 6.0, lastStudiedAt: isoDaysAgo(12), revisionIntervalDays: 7, difficulty: 'medium', importance: 4 },
    'g4-pc-u1-t1': { status: 'revised', confidence: 4, actualHours: 11.0, lastStudiedAt: isoDaysAgo(1), lastRevisedAt: isoDaysAgo(1), revisionIntervalDays: 9, difficulty: 'medium', importance: 5 },
    'g4-pc-u2': { status: 'studied_once', confidence: 4, actualHours: 5.0, lastStudiedAt: isoDaysAgo(5), revisionIntervalDays: 8, difficulty: 'easy', importance: 5 },
    'g4-pc-u7': { status: 'revised', confidence: 4, actualHours: 6.5, lastStudiedAt: isoDaysAgo(4), lastRevisedAt: isoDaysAgo(4), revisionIntervalDays: 10, difficulty: 'medium', importance: 5 },
  };

  for (const n of g4Nodes) {
    const preset = sampleStatuses[n.id] ?? {};
    progressMap[n.id] = {
      topicId: n.id,
      status: preset.status ?? 'not_started',
      confidence: preset.confidence ?? 2,
      estimatedHours: n.estimatedHours,
      actualHours: preset.actualHours ?? 0,
      lastStudiedAt: preset.lastStudiedAt,
      lastRevisedAt: preset.lastRevisedAt,
      revisionIntervalDays: preset.revisionIntervalDays ?? 3,
      difficulty: preset.difficulty ?? 'medium',
      importance: preset.importance ?? 3,
      resources: [],
    };
  }

  // Generate 8 weeks (56 days) of study sessions with realistic missed/rest days
  const topicCycle = [
    'g4-pa-u4-t1',
    'g4-pc-u1-t1',
    'g4-pa-u6-t1',
    'g4-pb-u1-t1',
    'g4-pa-u5-t2',
    'g4-pa-u1-t1',
    'g4-pa-u3-t1',
    'g4-pb-u1-t2',
  ];
  const sessions: StudySession[] = [];
  for (let d = 55; d >= 1; d--) {
    const date = isoDaysAgo(d);
    const dow = new Date(date).getDay();
    if (dow === 0) continue; // Rest day every Sunday
    if (d === 41 || d === 28 || d === 13 || d === 5) {
      // Missed day logged kindly with skip reason
      sessions.push({
        id: `demo-sess-skip-${d}`,
        examId: 'tnpsc-group-4',
        topicId: topicCycle[d % topicCycle.length],
        date,
        startedAt: `${date}T09:00:00Z`,
        plannedMinutes: 45,
        actualMinutes: 0,
        outcome: 'skip',
        skipReason: d === 13 ? 'work' : 'tired',
      });
      continue;
    }
    const topicA = topicCycle[d % topicCycle.length];
    const topicB = topicCycle[(d + 3) % topicCycle.length];
    sessions.push({
      id: `demo-sess-${d}-a`,
      examId: 'tnpsc-group-4',
      topicId: topicA,
      date,
      startedAt: `${date}T07:30:00Z`,
      plannedMinutes: 45,
      actualMinutes: 45,
      outcome: 'done',
    });
    sessions.push({
      id: `demo-sess-${d}-b`,
      examId: 'tnpsc-group-4',
      topicId: topicB,
      date,
      startedAt: `${date}T19:00:00Z`,
      plannedMinutes: 45,
      actualMinutes: d % 9 === 0 ? 25 : 45,
      outcome: d % 9 === 0 ? 'partial' : 'done',
    });
  }

  const nowIso = new Date().toISOString();
  const yesterdayIso = new Date(Date.now() - 86400000).toISOString();
  const futureIso = new Date(Date.now() + 4 * 86400000).toISOString();

  const flashcards: Flashcard[] = [
    {
      id: 'fc-1',
      examId: 'tnpsc-group-4',
      topicId: 'g4-pa-u4-t1',
      front: 'Article 21 of the Indian Constitution guarantees:',
      back: 'Protection of Life and Personal Liberty (உயிர் மற்றும் தனிநபர் சுதந்திரப் பாதுகாப்பு).',
      tags: ['polity', 'fundamental-rights'],
      createdAt: isoDaysAgo(20),
      due: yesterdayIso,
      stability: 5.2,
      difficulty: 4.8,
      elapsed_days: 6,
      scheduled_days: 5,
      reps: 3,
      lapses: 0,
      state: 2,
      last_review: isoDaysAgo(6),
    },
    {
      id: 'fc-2',
      examId: 'tnpsc-group-4',
      topicId: 'g4-pa-u6-t1',
      front: 'திருக்குறளில் உள்ள மொத்த அதிகாரங்கள் மற்றும் குறட்பாக்கள்?',
      back: '133 அதிகாரங்கள், 1330 குறட்பாக்கள் (அறம் 38, பொருள் 70, இன்பம் 25).',
      tags: ['thirukkural', 'tamil'],
      createdAt: isoDaysAgo(25),
      due: yesterdayIso,
      stability: 12.1,
      difficulty: 3.1,
      elapsed_days: 10,
      scheduled_days: 9,
      reps: 5,
      lapses: 0,
      state: 2,
      last_review: isoDaysAgo(10),
    },
    {
      id: 'fc-3',
      examId: 'tnpsc-group-4',
      topicId: 'g4-pc-u1-t1',
      front: 'வல்லினம் மிகும் இடங்கள்: {{c1::அந்த, இந்த, எந்த}} சுட்டு வினாப் பெயர்களின் பின் வல்லினம் மிகும்.',
      back: 'அந்த, இந்த, எந்த (உதா: அந்தப் பக்கம், இந்தக் கதை).',
      isCloze: true,
      tags: ['tamil-grammar', 'ilakkanam'],
      createdAt: isoDaysAgo(14),
      due: nowIso,
      stability: 3.4,
      difficulty: 5.4,
      elapsed_days: 4,
      scheduled_days: 3,
      reps: 2,
      lapses: 0,
      state: 2,
      last_review: isoDaysAgo(4),
    },
    {
      id: 'fc-4',
      examId: 'tnpsc-group-4',
      topicId: 'g4-pa-u1-t1',
      front: 'SI Unit of Electric Current & Luminous Intensity:',
      back: 'Ampere (A) and Candela (cd).',
      tags: ['science', 'physics'],
      createdAt: isoDaysAgo(18),
      due: nowIso,
      stability: 1.8,
      difficulty: 6.9,
      elapsed_days: 4,
      scheduled_days: 2,
      reps: 2,
      lapses: 1,
      state: 2,
      last_review: isoDaysAgo(4),
    },
    {
      id: 'fc-5',
      examId: 'tnpsc-group-4',
      topicId: 'g4-pa-u5-t2',
      front: 'முதல்வர் காலை உணவுத் திட்டம் (Chief Minister Breakfast Scheme) முதலில் தொடங்கப்பட்ட நாள்?',
      back: '15 செப்டம்பர் 2022 (மதுரை).',
      tags: ['tn-admin', 'schemes'],
      createdAt: isoDaysAgo(12),
      due: futureIso,
      stability: 9.0,
      difficulty: 4.0,
      elapsed_days: 3,
      scheduled_days: 7,
      reps: 3,
      lapses: 0,
      state: 2,
      last_review: isoDaysAgo(3),
    },
  ];

  const reviewLogs: ReviewLogRecord[] = [
    {
      id: 'rl-1',
      cardId: 'fc-1',
      topicId: 'g4-pa-u4-t1',
      rating: 3,
      state: 2,
      due: yesterdayIso,
      stability: 5.2,
      difficulty: 4.8,
      elapsed_days: 3,
      scheduled_days: 5,
      reviewedAt: isoDaysAgo(6),
    },
    {
      id: 'rl-2',
      cardId: 'fc-4',
      topicId: 'g4-pa-u1-t1',
      rating: 1,
      state: 3,
      due: nowIso,
      stability: 1.8,
      difficulty: 6.9,
      elapsed_days: 4,
      scheduled_days: 2,
      reviewedAt: isoDaysAgo(4),
    },
  ];

  // Build 6 demo mock tests with 20 questions each (120 questions total)
  const buildDemoAttempts = (seedOffset: number, sciCorrectRatio: number) => {
    const topics = [
      'g4-pa-u1-t1',
      'g4-pa-u3-t1',
      'g4-pa-u4-t1',
      'g4-pa-u5-t2',
      'g4-pa-u6-t1',
      'g4-pb-u1-t1',
      'g4-pc-u1-t1',
    ];
    return Array.from({ length: 20 }, (_, i) => {
      const qNum = i + 1;
      const topicId = topics[i % topics.length];
      const opts = ['A', 'B', 'C', 'D'];
      const key = opts[(i + seedOffset) % 4];
      const isSci = topicId === 'g4-pa-u1-t1';
      const isCorrect = isSci ? (i % 5) / 5 < sciCorrectRatio : (i + seedOffset) % 5 !== 0;
      const skipped = !isCorrect && (i + seedOffset) % 7 === 0;
      const userAnswer = skipped ? null : isCorrect ? key : opts[(opts.indexOf(key) + 1) % 4];
      return {
        questionNumber: qNum,
        sectionId: topicId.startsWith('g4-pc') ? 'g4-part-c-tamil' : topicId.startsWith('g4-pb') ? 'g4-part-b-apt' : 'g4-part-a-gs',
        topicId,
        questionType: 'MCQ' as const,
        userAnswer,
        tentativeKeyAnswer: key,
        finalKeyAnswer: key,
        timeSeconds: 45 + (i % 4) * 15,
        confidenceFlag: (isCorrect ? 'sure' : 'fifty_fifty') as 'sure' | 'fifty_fifty',
        difficultyBucket: (i % 3 === 0 ? 'hard' : i % 2 === 0 ? 'medium' : 'easy') as 'easy' | 'medium' | 'hard',
      };
    });
  };

  const mocks: MockTest[] = [
    {
      id: 'mock-1',
      examId: 'tnpsc-group-4',
      paperId: 'g4-part-a-gs',
      title: 'TNPSC Group 4 — Practice Set #1',
      sourceLabel: 'Self-timed OMR Practice',
      date: isoDaysAgo(48),
      durationMinutes: 60,
      keyStatus: 'final',
      attempts: buildDemoAttempts(1, 0.35),
      errorLogs: [
        {
          id: 'err-1',
          mockTestId: 'mock-1',
          questionNumber: 1,
          topicId: 'g4-pa-u1-t1',
          reason: 'concept_gap',
          correctionNote: 'Confused Pascal (pressure) with Newton (force).',
          createdAt: isoDaysAgo(48),
        },
      ],
    },
    {
      id: 'mock-2',
      examId: 'tnpsc-group-4',
      paperId: 'g4-part-a-gs',
      title: 'TNPSC Group 4 — Practice Set #2',
      sourceLabel: 'Self-timed OMR Practice',
      date: isoDaysAgo(39),
      durationMinutes: 60,
      keyStatus: 'final',
      attempts: buildDemoAttempts(2, 0.4),
      errorLogs: [
        {
          id: 'err-2',
          mockTestId: 'mock-2',
          questionNumber: 8,
          topicId: 'g4-pa-u1-t1',
          reason: 'fact_not_remembered',
          correctionNote: 'Vitamin D deficiency -> Rickets in children.',
          createdAt: isoDaysAgo(39),
        },
      ],
    },
    {
      id: 'mock-3',
      examId: 'tnpsc-group-4',
      paperId: 'g4-part-a-gs',
      title: 'TNPSC Group 4 — Practice Set #3',
      sourceLabel: 'Self-timed OMR Practice',
      date: isoDaysAgo(30),
      durationMinutes: 60,
      keyStatus: 'final',
      attempts: buildDemoAttempts(3, 0.45),
      errorLogs: [
        {
          id: 'err-3',
          mockTestId: 'mock-3',
          questionNumber: 15,
          topicId: 'g4-pa-u1-t1',
          reason: 'concept_gap',
          correctionNote: 'Convex mirror diverges; concave converges.',
          createdAt: isoDaysAgo(30),
        },
      ],
    },
    {
      id: 'mock-4',
      examId: 'tnpsc-group-4',
      paperId: 'g4-part-a-gs',
      title: 'TNPSC Group 4 — Practice Set #4',
      sourceLabel: 'Self-timed OMR Practice',
      date: isoDaysAgo(21),
      durationMinutes: 60,
      keyStatus: 'final',
      attempts: buildDemoAttempts(4, 0.4),
      errorLogs: [
        {
          id: 'err-4',
          mockTestId: 'mock-4',
          questionNumber: 2,
          topicId: 'g4-pa-u3-t1',
          reason: 'trap_option',
          correctionNote: 'Rajaraja I built Brihadeeswarar; Rajendra I built Gangaikonda Cholapuram.',
          createdAt: isoDaysAgo(21),
        },
      ],
    },
    {
      id: 'mock-5',
      examId: 'tnpsc-group-4',
      paperId: 'g4-part-a-gs',
      title: 'TNPSC Group 4 — Practice Set #5',
      sourceLabel: 'Self-timed OMR Practice',
      date: isoDaysAgo(11),
      durationMinutes: 60,
      keyStatus: 'final',
      attempts: buildDemoAttempts(5, 0.42),
      errorLogs: [],
    },
    {
      id: 'mock-6',
      examId: 'tnpsc-group-4',
      paperId: 'g4-part-a-gs',
      title: 'TNPSC Group 4 — Practice Set #6',
      sourceLabel: 'Official PYQ Timed Run',
      date: isoDaysAgo(4),
      durationMinutes: 60,
      keyStatus: 'tentative',
      officialPaperUrl: 'https://www.tnpsc.gov.in/english/previous_question_papers.html',
      attempts: buildDemoAttempts(6, 0.42),
      errorLogs: [
        {
          id: 'err-6',
          mockTestId: 'mock-6',
          questionNumber: 1,
          topicId: 'g4-pa-u1-t1',
          reason: 'concept_gap',
          correctionNote: 'Review Ohm’s law series vs parallel equivalent resistance.',
          createdAt: isoDaysAgo(4),
        },
      ],
    },
  ];

  const currentAffairs: CurrentAffairEntry[] = [
    {
      id: 'ca-1',
      date: isoDaysAgo(3),
      link: 'https://www.tn.gov.in/',
      note: 'TN Budget: expansion of Tamil Pudhalvan & Pudhumai Penn higher education monthly grant schemes.',
      tags: ['tamil_nadu', 'economy'],
      topicIds: ['g4-pa-u5-t2'],
    },
    {
      id: 'ca-2',
      date: isoDaysAgo(7),
      link: 'https://pib.gov.in/',
      note: 'ISRO space-docking milestone and orbital debris mitigation guidelines noted in my own words.',
      tags: ['science', 'national'],
      topicIds: ['g4-pa-u1-t1'],
    },
  ];

  const pastPaperTags: PastPaperTag[] = [
    {
      id: 'pyq-1',
      examId: 'tnpsc-group-4',
      year: 2024,
      paperId: 'g4-part-a-gs',
      questionNumber: 14,
      topicId: 'g4-pa-u4-t1',
      marks: 1.5,
      officialPaperUrl: 'https://www.tnpsc.gov.in/english/previous_question_papers.html',
    },
    {
      id: 'pyq-2',
      examId: 'tnpsc-group-4',
      year: 2024,
      paperId: 'g4-part-a-gs',
      questionNumber: 29,
      topicId: 'g4-pa-u6-t1',
      marks: 1.5,
      officialPaperUrl: 'https://www.tnpsc.gov.in/english/previous_question_papers.html',
    },
    {
      id: 'pyq-3',
      examId: 'tnpsc-group-4',
      year: 2022,
      paperId: 'g4-part-a-gs',
      questionNumber: 41,
      topicId: 'g4-pa-u6-t1',
      marks: 1.5,
      officialPaperUrl: 'https://www.tnpsc.gov.in/english/previous_question_papers.html',
    },
    {
      id: 'pyq-4',
      examId: 'tnpsc-group-4',
      year: 2024,
      paperId: 'g4-part-c-tamil',
      questionNumber: 12,
      topicId: 'g4-pc-u1-t1',
      marks: 1.5,
      officialPaperUrl: 'https://www.tnpsc.gov.in/english/previous_question_papers.html',
    },
  ];

  const notes: StudyNote[] = [
    {
      id: 'note-1',
      examId: 'tnpsc-group-4',
      topicId: 'g4-pa-u4-t1',
      title: 'அடிப்படை உரிமைகள் (Articles 12–35)',
      markdown:
        '## முக்கிய சரத்துகள்\n- **Art 14**: சட்டத்தின் முன் சமத்துவம்\n- **Art 17**: தீண்டாமை ஒழிப்பு\n- **Art 21**: உயிர் மற்றும் தனிநபர் சுதந்திரம்\n- **Art 32**: அரசியலமைப்புத் தீர்வுகளுக்கான உரிமை (Heart & Soul - Dr. B.R. Ambedkar)',
      tags: ['polity', 'tamil'],
      updatedAt: isoDaysAgo(3),
      rereadReminderDays: 10,
      nextRereadAt: isoDaysFromNow(7),
    },
    {
      id: 'note-2',
      examId: 'tnpsc-group-4',
      topicId: 'g4-pa-u6-t1',
      title: 'சங்க இலக்கியம் & கீழடி அகழாய்வு',
      markdown:
        '- **கீழடி (சிவகங்கை)**: வைகை நதிக்கரை நகர நாகரிகம், தமிழ் பிராமி எழுத்துக்கள் (6th century BCE evidence).\n- **திருக்குறள்**: உலகப் பொதுமறை, 133 அதிகாரங்கள்.',
      tags: ['sangam', 'keezhadi', 'tn-history'],
      updatedAt: isoDaysAgo(5),
    },
  ];

  const today = isoDaysAgo(0);
  const plannerConfig: PlannerConfig = {
    examId: 'tnpsc-group-4',
    targetDate: isoDaysFromNow(90),
    weekdayHours: 2.5,
    weekendHours: 4.0,
    dailyHardCapHours: 8,
    restDayOfWeek: 0, // Sunday rest
    maxContinuousMinutes: 45,
    breakMinutes: 10,
    longBreakMinutes: 25,
    morningPreferredCategories: ['Tamil', 'Aptitude'],
    exceptions: [],
    desiredRetention: 0.9,
  };

  const plannedBlocks: PlannedBlock[] = [
    {
      id: 'blk-today-1',
      date: today,
      topicId: 'g4-pa-u4-t1',
      title: {
        en: 'Indian Polity — Fundamental Rights',
        ta: 'இந்திய அரசியலமைப்பு — அடிப்படை உரிமைகள்',
      },
      kind: 'study',
      minutes: 45,
      reason: {
        en: 'High exam weightage (15 Qs in Unit IV)',
        ta: 'அதிக வினா எடை (அலகு IV - 15 வினாக்கள்)',
      },
      status: 'planned',
    },
    {
      id: 'blk-today-2',
      date: today,
      topicId: 'g4-pa-u6-t1',
      title: {
        en: 'History — Sangam Literature',
        ta: 'வரலாறு — சங்க இலக்கியம்',
      },
      kind: 'revision',
      minutes: 45,
      reason: {
        en: 'Due for expanding revision cycle',
        ta: 'விரிவு இடைவெளி திருப்புதலுக்கு உரியது',
      },
      status: 'planned',
    },
    {
      id: 'blk-today-3',
      date: today,
      topicId: 'g4-pb-u1-t1',
      title: {
        en: 'Aptitude — Percentages',
        ta: 'கணிதம் — சதவீதம்',
      },
      kind: 'revision',
      minutes: 30,
      reason: {
        en: 'Interleaved after Polity/History to avoid fatigue',
        ta: 'மனச் சோர்வைத் தவிர்க்க மாற்றிப் படிக்க',
      },
      status: 'planned',
    },
  ];

  return {
    activeExamId: 'tnpsc-group-4',
    progressMap,
    sessions,
    flashcards,
    reviewLogs,
    mocks,
    currentAffairs,
    pastPaperTags,
    notes,
    plannerConfig,
    plannedBlocks,
    wellbeing: {
      sleepReminderTime: '22:30',
      breakIntervalMinutes: 45,
      showEncouragement: true,
    },
  };
}
