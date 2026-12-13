import type {
  BilingualText,
  ErrorReason,
  MockQuestionAttempt,
  PastPaperTag,
  SyllabusNode,
} from '../types/domain';
import { matchesBilingualQuery } from './tamil';

export const ERROR_REASON_LABELS: Record<ErrorReason, BilingualText> = {
  concept_gap: { en: 'Concept gap', ta: 'கருத்துப் புரிதல் குறைவு' },
  fact_not_remembered: { en: 'Fact / formula not remembered', ta: 'தகவல் / சூத்திரம் மறதி' },
  careless_mistake: { en: 'Careless mistake', ta: 'கவனக்குறைவு பிழை' },
  misread: { en: 'Misread question', ta: 'வினாவைத் தவறாகப் படித்தல்' },
  time_pressure: { en: 'Time pressure', ta: 'நேர அழுத்தம்' },
  guessed_wrongly: { en: 'Guessed wrongly', ta: 'தவறான ஊகம்' },
  trap_option: { en: 'Trap option', ta: 'குழப்ப விடைப் பொறி' },
  unknown: { en: 'Unknown', ta: 'தெரியவில்லை' },
};

const KEYWORD_HINTS: Array<{ keywords: string[]; topicPattern: RegExp }> = [
  { keywords: ['fundamental', 'article', 'constitution', 'parliament', 'polity', 'அரசியலமைப்பு', 'உரிமை'], topicPattern: /polity|constitution|rights/i },
  { keywords: ['sangam', 'thirukkural', 'keezhadi', 'chola', 'சங்க', 'திருக்குறள்', 'கீழடி'], topicPattern: /sangam|tamil|heritage/i },
  { keywords: ['percentage', 'ratio', 'interest', 'hcf', 'lcm', 'area', 'சதவீதம்', 'வட்டி'], topicPattern: /aptitude|percentage|simplification/i },
  { keywords: ['ohm', 'newton', 'vitamin', 'physics', 'chemistry', 'biology', 'அறிவியல்'], topicPattern: /science|mechanics|elements/i },
  { keywords: ['monsoon', 'river', 'soil', 'geography', 'பருவமழை', 'ஆறு'], topicPattern: /geography|earth/i },
  { keywords: ['gdp', 'rbi', 'gst', 'niti', 'scheme', 'economy', 'பொருளாதாரம்'], topicPattern: /economy|welfare/i },
  { keywords: ['ilakkanam', 'grammar', 'sandhi', 'இலக்கணம்', 'வல்லினம்', 'புணர்ச்சி'], topicPattern: /grammar|ezhuththu|ilakkanam/i },
  { keywords: ['tcp', 'ip', 'osi', 'routing', 'network'], topicPattern: /networks/i },
  { keywords: ['sql', 'normal form', 'transaction', 'b+ tree', 'database'], topicPattern: /databases/i },
  { keywords: ['deadlock', 'paging', 'semaphore', 'scheduling', 'os'], topicPattern: /operating systems/i },
];

export function suggestTopicsForQuestion(params: {
  hintText: string;
  questionNumber: number;
  topics: SyllabusNode[];
  historicalTags?: PastPaperTag[];
}): Array<{ topicId: string; title: BilingualText; confidence: 'high' | 'medium'; reason: string }> {
  const parentIds = new Set(params.topics.map((n) => n.parentId).filter(Boolean));
  const leafTopics = params.topics.filter((n) => !parentIds.has(n.id));
  const suggestions: Array<{
    topicId: string;
    title: BilingualText;
    confidence: 'high' | 'medium';
    reason: string;
  }> = [];
  const seen = new Set<string>();

  const cleanHint = params.hintText.trim().toLowerCase();

  // 1. Direct bilingual query match
  if (cleanHint) {
    for (const topic of leafTopics) {
      if (matchesBilingualQuery(cleanHint, [topic.title.en, topic.title.ta])) {
        seen.add(topic.id);
        suggestions.push({
          topicId: topic.id,
          title: topic.title,
          confidence: 'high',
          reason: 'Direct topic title match',
        });
      }
    }
  }

  // 2. Domain keyword heuristic
  if (cleanHint) {
    for (const rule of KEYWORD_HINTS) {
      if (rule.keywords.some((kw) => cleanHint.includes(kw))) {
        for (const topic of leafTopics) {
          if (!seen.has(topic.id) && rule.topicPattern.test(topic.title.en)) {
            seen.add(topic.id);
            suggestions.push({
              topicId: topic.id,
              title: topic.title,
              confidence: 'medium',
              reason: 'Keyword match',
            });
          }
        }
      }
    }
  }

  // 3. Previously tagged similar question position
  if (params.historicalTags?.length) {
    const nearTag = params.historicalTags.find(
      (t) => Math.abs(t.questionNumber - params.questionNumber) <= 2
    );
    if (nearTag && !seen.has(nearTag.topicId)) {
      const node = leafTopics.find((n) => n.id === nearTag.topicId);
      if (node) {
        seen.add(node.id);
        suggestions.push({
          topicId: node.id,
          title: node.title,
          confidence: 'medium',
          reason: `Previously tagged near Q${nearTag.questionNumber}`,
        });
      }
    }
  }

  return suggestions.slice(0, 4);
}

export function getTaggingCoverage(attempts: MockQuestionAttempt[]): {
  tagged: number;
  total: number;
  percent: number;
} {
  const total = attempts.length;
  const tagged = attempts.filter((a) => Boolean(a.topicId)).length;
  return {
    tagged,
    total,
    percent: total > 0 ? Math.round((tagged / total) * 100) : 0,
  };
}
