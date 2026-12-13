import type {
  BilingualText,
  PlannedBlock,
  PlannerConfig,
  StudySession,
  SyllabusNode,
  TopicProgress,
} from '../types/domain';

export interface PlanGenerationResult {
  blocks: PlannedBlock[];
  totalPlannedHours: number;
  totalRequiredHours: number;
  coveragePossible: boolean;
  coveredTopicCount: number;
  totalRemainingTopicCount: number;
  plannedRevisionCycles: number;
  droppedTopics: Array<{ topicId: string; title: BilingualText }>;
  honestWarning?: BilingualText;
  replanSummary?: BilingualText;
}

function addDaysIso(startIso: string, offset: number): string {
  const d = new Date(startIso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

function getDayOfWeek(iso: string): number {
  return new Date(iso + 'T00:00:00Z').getUTCDay();
}

export function getAvailableMinutesForDate(dateIso: string, config: PlannerConfig): number {
  const exc = config.exceptions.find((e) => e.date === dateIso);
  if (exc) {
    return Math.round(Math.min(exc.availableHours, config.dailyHardCapHours) * 60);
  }
  const dow = getDayOfWeek(dateIso);
  if (config.restDayOfWeek >= 0 && dow === config.restDayOfWeek) {
    return 0; // Respect rest day strictly
  }
  const isWeekend = dow === 0 || dow === 6;
  const rawHours = isWeekend ? config.weekendHours : config.weekdayHours;
  const capped = Math.min(rawHours, config.dailyHardCapHours);
  return Math.max(0, Math.round(capped * 60));
}

export function generateStudyPlan(params: {
  startDateIso: string;
  config: PlannerConfig;
  nodes: SyllabusNode[];
  progressMap: Record<string, TopicProgress>;
  maxDaysToPlan?: number;
}): PlanGenerationResult {
  const { startDateIso, config, nodes, progressMap } = params;
  const targetMs = new Date(config.targetDate + 'T00:00:00Z').getTime();
  const startMs = new Date(startDateIso + 'T00:00:00Z').getTime();
  const totalDays = Math.max(1, Math.ceil((targetMs - startMs) / 86400000));
  const horizonDays = Math.min(totalDays, params.maxDaysToPlan ?? totalDays);

  const parentIds = new Set(nodes.map((n) => n.parentId).filter(Boolean));
  const leafNodes = nodes.filter((n) => !parentIds.has(n.id));

  // Build prioritized topic queue (importance, low confidence / weakness, remaining hours)
  interface TopicWork {
    node: SyllabusNode;
    remainingMinutes: number;
    priorityScore: number;
  }

  const workQueue: TopicWork[] = [];
  let totalRequiredMinutes = 0;

  for (const node of leafNodes) {
    const prog = progressMap[node.id];
    const estMin = Math.max(30, Math.round((prog?.estimatedHours ?? node.estimatedHours) * 60));
    const actMin = Math.round((prog?.actualHours ?? 0) * 60);
    const remMin = prog?.status === 'mastered' ? 0 : Math.max(0, estMin - actMin);
    if (remMin <= 0) continue;

    const importance = prog?.importance ?? (node.questionWeightageHint ? Math.min(5, Math.ceil(node.questionWeightageHint / 5)) : 3);
    const weakness = 6 - (prog?.confidence ?? 2);
    const priorityScore = importance * 2 + weakness;
    totalRequiredMinutes += remMin;
    workQueue.push({ node, remainingMinutes: remMin, priorityScore });
  }

  // Sort high-priority first
  workQueue.sort((a, b) => b.priorityScore - a.priorityScore);

  const blocks: PlannedBlock[] = [];
  let totalPlannedMinutes = 0;
  let plannedRevisionCycles = 0;
  let lastSubjectGroup: string | null = null;

  for (let d = 0; d < horizonDays; d++) {
    const dateIso = addDaysIso(startDateIso, d);
    const dow = getDayOfWeek(dateIso);
    const availMin = getAvailableMinutesForDate(dateIso, config);

    if (availMin === 0) {
      blocks.push({
        id: `plan-${dateIso}-rest`,
        date: dateIso,
        title: { en: 'Scheduled Rest & Recovery Day', ta: 'திட்டமிட்ட ஓய்வு நாள்' },
        kind: 'rest',
        minutes: 0,
        reason: {
          en: 'Rest days protect long-term memory consolidation and prevent burnout.',
          ta: 'ஓய்வு நாட்கள் நீண்டகால நினைவாற்றலைப் பாதுகாக்கின்றன.',
        },
        status: 'planned',
      });
      continue;
    }

    let remainingDayMin = availMin;

    // Buffer every 7th active cycle (last day before exam or every 14th day)
    if (d > 0 && d % 14 === 13) {
      const bufMin = Math.min(remainingDayMin, 45);
      blocks.push({
        id: `plan-${dateIso}-buf`,
        date: dateIso,
        title: { en: 'Buffer & Catch-up Slot', ta: 'இடையக & மீள்நிரப்பு நேரம்' },
        kind: 'buffer',
        minutes: bufMin,
        reason: {
          en: 'Built-in buffer absorbs unexpected delays without stress.',
          ta: 'எதிர்பாராத தாமதங்களைச் சமாளிக்க இடையக நேரம்.',
        },
        status: 'planned',
      });
      remainingDayMin -= bufMin;
      totalPlannedMinutes += bufMin;
    }

    // Reserve daily flashcards (15m) + current affairs (15m) if >= 90m available
    if (remainingDayMin >= 90) {
      blocks.push({
        id: `plan-${dateIso}-fc`,
        date: dateIso,
        title: { en: 'FSRS Flashcards Due', ta: 'FSRS நினைவு அட்டைகள்' },
        kind: 'flashcards',
        minutes: 15,
        reason: { en: 'Daily spaced retrieval keeps recall above target.', ta: 'தினசரி நினைவுப் பயிற்சி.' },
        status: 'planned',
      });
      blocks.push({
        id: `plan-${dateIso}-ca`,
        date: dateIso,
        title: { en: 'Current Affairs Note Capture', ta: 'நடப்பு நிகழ்வுகள் குறிப்பு' },
        kind: 'current_affairs',
        minutes: 15,
        reason: { en: 'Short daily synthesis mapped to syllabus tags.', ta: 'பாடத்திட்டத்துடன் இணைந்த தினசரி குறிப்பு.' },
        status: 'planned',
      });
      remainingDayMin -= 30;
      totalPlannedMinutes += 30;
    }

    // Weekend Mock + Error Log slot
    if (dow === 6 && remainingDayMin >= 60) {
      const mockMin = Math.min(90, remainingDayMin - 20);
      blocks.push({
        id: `plan-${dateIso}-mock`,
        date: dateIso,
        title: { en: 'Timed Mock & Error-Log Review', ta: 'நேர மாதிரித் தேர்வு & பிழை ஆய்வு' },
        kind: 'mock',
        minutes: mockMin,
        reason: {
          en: 'Weekly retrieval test + mistake analysis.',
          ta: 'வாராந்திர மாதிரித் தேர்வு மற்றும் பிழை பகுப்பாய்வு.',
        },
        status: 'planned',
      });
      remainingDayMin -= mockMin;
      totalPlannedMinutes += mockMin;
    }

    // Fill remaining daily time with interleaved study blocks
    const blockCap = Math.max(25, Math.min(60, config.maxContinuousMinutes));
    let safety = 0;
    while (remainingDayMin >= 25 && safety < 8) {
      safety++;
      const activeItems = workQueue.filter((w) => w.remainingMinutes > 0);
      if (activeItems.length === 0) {
        // Syllabus covered -> allocate revision cycles!
        const revNode = leafNodes[(d + safety) % leafNodes.length];
        if (!revNode) break;
        const revMin = Math.min(remainingDayMin, blockCap);
        blocks.push({
          id: `plan-${dateIso}-rev-${safety}`,
          date: dateIso,
          topicId: revNode.id,
          title: {
            en: `Revise: ${revNode.title.en}`,
            ta: revNode.title.ta ? `திருப்புதல்: ${revNode.title.ta}` : undefined,
          },
          kind: 'revision',
          minutes: revMin,
          reason: {
            en: 'Scheduled revision cycle after coverage.',
            ta: 'பாடத்திட்டத்திற்குப் பிந்தைய திருப்புதல் சுழற்சி.',
          },
          status: 'planned',
        });
        remainingDayMin -= revMin;
        totalPlannedMinutes += revMin;
        plannedRevisionCycles++;
        continue;
      }

      // Interleave: prefer a different parentId from lastSubjectGroup when available
      const interleaved =
        activeItems.find((w) => w.node.parentId !== lastSubjectGroup) ?? activeItems[0];
      const didInterleave =
        lastSubjectGroup !== null && interleaved.node.parentId !== lastSubjectGroup;

      const chunk = Math.min(remainingDayMin, blockCap, Math.max(25, interleaved.remainingMinutes));
      interleaved.remainingMinutes = Math.max(0, interleaved.remainingMinutes - chunk);
      lastSubjectGroup = interleaved.node.parentId;

      blocks.push({
        id: `plan-${dateIso}-${interleaved.node.id}-${safety}`,
        date: dateIso,
        topicId: interleaved.node.id,
        title: interleaved.node.title,
        kind: 'study',
        minutes: chunk,
        reason: didInterleave
          ? {
              en: 'Interleaved subject switch to strengthen discrimination & prevent fatigue',
              ta: 'கவனச் சோர்வைத் தவிர்க்க பாடம் மாற்றித் திட்டமிடப்பட்டது',
            }
          : {
              en: 'Prioritized by exam importance, confidence & remaining time',
              ta: 'தேர்வு முக்கியத்துவம் மற்றும் மீதமுள்ள நேரத்தின் அடிப்படையில்',
            },
        status: 'planned',
      });

      remainingDayMin -= chunk;
      totalPlannedMinutes += chunk;
    }
  }

  const droppedTopics = workQueue
    .filter((w) => w.remainingMinutes > 0)
    .sort((a, b) => a.priorityScore - b.priorityScore) // lowest-priority dropped first
    .map((w) => ({ topicId: w.node.id, title: w.node.title }));

  const coveredTopicCount = workQueue.length - droppedTopics.length;
  const coveragePossible = droppedTopics.length === 0;

  let honestWarning: BilingualText | undefined;
  if (!coveragePossible) {
    honestWarning = {
      en: `Honest heads-up: ${droppedTopics.length} lower-priority topic(s) do not fit before ${config.targetDate} at current hours. Options: raise daily hours within your ${config.dailyHardCapHours}h guardrail, trim lower-weight topics, or adjust your target date.`,
      ta: `நேர்மையான தகவல்: தற்போதைய நேர அளவில் ${droppedTopics.length} குறைந்த முன்னுரிமை தலைப்புகள் ${config.targetDate}-க்குள் அடங்காது. விருப்பங்கள்: தினசரி நேரத்தை ${config.dailyHardCapHours} மணி வரம்புக்குள் உயர்த்தவும், குறைந்த எடை தலைப்புகளைக் குறைக்கவும், அல்லது இலக்கு தேதியை மாற்றவும்.`,
    };
  }

  return {
    blocks,
    totalPlannedHours: Number((totalPlannedMinutes / 60).toFixed(1)),
    totalRequiredHours: Number((totalRequiredMinutes / 60).toFixed(1)),
    coveragePossible,
    coveredTopicCount,
    totalRemainingTopicCount: workQueue.length,
    plannedRevisionCycles,
    droppedTopics,
    honestWarning,
  };
}

/**
 * Kind re-planning after missed days or long sessions:
 * Never shames the user; explains what shifted, drops lowest-value items first if needed,
 * and warns honestly if remaining hours cannot cover everything.
 */
export function replanAfterMissedDays(params: {
  todayIso: string;
  missedDates: string[];
  config: PlannerConfig;
  nodes: SyllabusNode[];
  progressMap: Record<string, TopicProgress>;
  recentSessions?: StudySession[];
}): PlanGenerationResult {
  const res = generateStudyPlan({
    startDateIso: params.todayIso,
    config: params.config,
    nodes: params.nodes,
    progressMap: params.progressMap,
  });

  const missedCount = params.missedDates.length;
  const droppedText =
    res.droppedTopics.length > 0
      ? ` ${res.droppedTopics.length} lower-priority topic(s) were deferred first to protect core units.`
      : ' All remaining core topics still fit comfortably with rest days preserved.';

  return {
    ...res,
    replanSummary: {
      en: `Rebalanced gently across remaining days after ${missedCount} missed/rest day(s).${droppedText}`,
      ta: `${missedCount} தவறிய/ஓய்வு நாட்களுக்குப் பிறகு மீதமுள்ள நாட்களில் மென்மையாக மறுசீரமைக்கப்பட்டது.`,
    },
  };
}
