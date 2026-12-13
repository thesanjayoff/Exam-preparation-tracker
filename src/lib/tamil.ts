/**
 * Tamil Unicode, stemming, phonetic transliteration, search, numerals, and TTS provider adapters.
 */

const TAMIL_CONSONANTS: Array<[string, string]> = [
  ['ksh', 'க்ஷ'],
  ['sh', 'ஷ'],
  ['ng', 'ங'],
  ['nj', 'ஞ'],
  ['th', 'த'],
  ['dh', 'த'],
  ['zh', 'ழ'],
  ['nd', 'ந'],
  ['rr', 'ற'],
  ['R', 'ற'],
  ['nn', 'ண'],
  ['ll', 'ள'],
  ['ch', 'ச'],
  ['k', 'க'],
  ['g', 'க'],
  ['s', 'ச'],
  ['j', 'ஜ'],
  ['t', 'த'],
  ['d', 'ட'],
  ['n', 'ன'],
  ['p', 'ப'],
  ['b', 'ப'],
  ['m', 'ம'],
  ['y', 'ய'],
  ['r', 'ர'],
  ['l', 'ல'],
  ['v', 'வ'],
  ['w', 'வ'],
  ['h', 'ஹ'],
];

const TAMIL_VOWELS_INDEPENDENT: Array<[string, string]> = [
  ['au', 'ஔ'],
  ['ai', 'ஐ'],
  ['aa', 'ஆ'],
  ['ee', 'ஈ'],
  ['ii', 'ஈ'],
  ['oo', 'ஊ'],
  ['uu', 'ஊ'],
  ['a', 'அ'],
  ['i', 'இ'],
  ['u', 'உ'],
  ['e', 'எ'],
  ['E', 'ஏ'],
  ['o', 'ஒ'],
  ['O', 'ஓ'],
];

const TAMIL_VOWEL_SIGNS: Array<[string, string]> = [
  ['au', 'ௌ'],
  ['ai', 'ை'],
  ['aa', 'ா'],
  ['ee', 'ீ'],
  ['ii', 'ீ'],
  ['oo', 'ூ'],
  ['uu', 'ூ'],
  ['a', ''],
  ['i', 'ி'],
  ['u', 'ு'],
  ['e', 'ெ'],
  ['E', 'ே'],
  ['o', 'ொ'],
  ['O', 'ோ'],
];

const PULLI = '்';

/**
 * Phonetic Latin-to-Tamil transliterator for fast mobile Tamil input.
 * Example: "tamizh" -> "தமிழ்", "thirukkural" -> "திருக்குறள்", "kalvi" -> "கல்வி"
 */
export function transliterateToTamil(input: string): string {
  const words = input.split(/(\s+)/);
  return words
    .map((token) => {
      if (!token || /^\s+$/.test(token)) return token;
      // Preserve pure Tamil or numbers/punctuation
      if (!/[a-zA-Z]/.test(token)) return token;

      let out = '';
      let i = 0;
      const s = token;

      while (i < s.length) {
        // Check consonant match
        let matchedCons: [string, string] | undefined;
        const rawSlice = s.slice(i);
        const lowerSlice = rawSlice.toLowerCase();
        for (const pair of TAMIL_CONSONANTS) {
          const isCaseSensitive = pair[0] === 'R';
          if (isCaseSensitive ? rawSlice.startsWith(pair[0]) : lowerSlice.startsWith(pair[0])) {
            matchedCons = pair;
            break;
          }
        }

        if (matchedCons) {
          const base = matchedCons[1];
          i += matchedCons[0].length;

          // Handle doubled consonant (e.g. kk -> க்க)
          const nextLower = s.slice(i).toLowerCase();
          if (nextLower.startsWith(matchedCons[0]) && matchedCons[0].length === 1) {
            out += base + PULLI;
            continue;
          }

          // Check vowel sign right after consonant
          let matchedVowel: [string, string] | undefined;
          const afterCons = s.slice(i);
          for (const [vKey, vSign] of TAMIL_VOWEL_SIGNS) {
            if (
              vKey === 'E' || vKey === 'O'
                ? afterCons.startsWith(vKey)
                : afterCons.toLowerCase().startsWith(vKey)
            ) {
              matchedVowel = [vKey, vSign];
              break;
            }
          }

          if (matchedVowel) {
            out += base + matchedVowel[1];
            i += matchedVowel[0].length;
          } else {
            out += base + PULLI;
          }
          continue;
        }

        // Independent vowel
        let matchedInd: [string, string] | undefined;
        const rest = s.slice(i);
        for (const [vKey, vChar] of TAMIL_VOWELS_INDEPENDENT) {
          if (
            vKey === 'E' || vKey === 'O'
              ? rest.startsWith(vKey)
              : rest.toLowerCase().startsWith(vKey)
          ) {
            matchedInd = [vKey, vChar];
            break;
          }
        }

        if (matchedInd) {
          out += matchedInd[1];
          i += matchedInd[0].length;
          continue;
        }

        // Fallback character
        out += s[i];
        i++;
      }

      return out;
    })
    .join('');
}

const TAMIL_SUFFIXES = [
  'களுக்குள்',
  'ங்களின்',
  'த்துக்கும்',
  'களை',
  'களும்',
  'களில்',
  'க்கில்',
  'க்கு',
  'க்கள்',
  'கள்',
  'த்தின்',
  'த்தில்',
  'த்தை',
  'த்து',
  'ுடைய',
  'ால்',
  'ில்',
  'ின்',
  'ும்',
  'ை',
];

export function stemTamilWord(word: string): string {
  const norm = word.normalize('NFC').trim();
  if (!/[\u0B80-\u0BFF]/.test(norm)) {
    return norm.toLowerCase();
  }
  for (const suffix of TAMIL_SUFFIXES) {
    if (norm.length > suffix.length + 2 && norm.endsWith(suffix)) {
      return norm.slice(0, norm.length - suffix.length);
    }
  }
  return norm;
}

const TAMIL_TO_LATIN: Record<string, string> = {
  அ: 'a', ஆ: 'aa', இ: 'i', ஈ: 'ee', உ: 'u', ஊ: 'oo', எ: 'e', ஏ: 'e', ஐ: 'ai', ஒ: 'o', ஓ: 'o', ஔ: 'au',
  க: 'ka', ங: 'nga', ச: 'sa', ஞ: 'nja', ட: 'ta', ண: 'na', த: 'tha', ந: 'na', ப: 'pa', ம: 'ma',
  ய: 'ya', ர: 'ra', ல: 'la', வ: 'va', ழ: 'zha', ள: 'la', ற: 'ra', ன: 'na', ஜ: 'ja', ஷ: 'sha', ஸ: 'sa', ஹ: 'ha',
  'ா': 'a', 'ி': 'i', 'ீ': 'ee', 'ு': 'u', 'ூ': 'oo', 'ெ': 'e', 'ே': 'e', 'ை': 'ai', 'ொ': 'o', 'ோ': 'o', 'ௌ': 'au', '்': '',
};

export function romanizeTamil(text: string): string {
  let res = '';
  for (const ch of text.normalize('NFC')) {
    if (TAMIL_TO_LATIN[ch] !== undefined) {
      // Remove inherent 'a' before explicit vowel sign or pulli
      if ((ch === '்' || /[\u0BBE-\u0BCC]/.test(ch)) && res.endsWith('a')) {
        res = res.slice(0, -1);
      }
      res += TAMIL_TO_LATIN[ch];
    } else {
      res += ch;
    }
  }
  return res.toLowerCase();
}

/**
 * Bilingual search matcher supporting English, Tamil Unicode (with stemming),
 * and Latin/Tanglish transliteration queries (e.g. "thirukkural" matches "திருக்குறள்").
 */
export function matchesBilingualQuery(
  query: string,
  candidates: Array<string | undefined>
): boolean {
  const q = query.normalize('NFC').trim();
  if (!q) return true;

  const qLower = q.toLowerCase();
  const qStem = stemTamilWord(q);
  const qTranslit = /[a-zA-Z]/.test(q) ? transliterateToTamil(q) : '';
  const qTranslitStem = qTranslit ? stemTamilWord(qTranslit) : '';

  const corpus = candidates
    .filter((c): c is string => Boolean(c))
    .map((c) => c.normalize('NFC'));

  for (const text of corpus) {
    const lower = text.toLowerCase();
    if (lower.includes(qLower)) return true;

    const words = text.split(/\s+/);
    for (const w of words) {
      const stemmed = stemTamilWord(w);
      if (stemmed.includes(qStem) || (qTranslitStem && stemmed.includes(qTranslitStem))) {
        return true;
      }
    }

    if (/[\u0B80-\u0BFF]/.test(text)) {
      const roman = romanizeTamil(text);
      if (roman.includes(qLower.replace(/[^a-z0-9]/g, ''))) {
        return true;
      }
    }
  }
  return false;
}

const TAMIL_DIGITS = ['௦', '௧', '௨', '௩', '௪', '௫', '௬', '௭', '௮', '௯'];

export function toTamilNumerals(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => TAMIL_DIGITS[Number(d)]);
}

export function fromTamilNumerals(input: string): string {
  return input.replace(/[௦-௯]/g, (ch) => String(TAMIL_DIGITS.indexOf(ch)));
}

export type TtsProvider = 'offline-speech' | 'bhashini' | 'sarvam';

export interface TtsOptions {
  provider: TtsProvider;
  endpoint?: string;
  apiKey?: string;
  lang: 'en' | 'ta';
}

/**
 * Provider adapter for Tamil & English Text-to-Speech (Bhashini, Sarvam AI, or offline Web Speech API).
 */
export async function speakText(text: string, opts: TtsOptions): Promise<{ ok: boolean; mode: TtsProvider; note?: string }> {
  const clean = text.trim();
  if (!clean) return { ok: false, mode: opts.provider, note: 'Empty text' };

  if (opts.provider === 'bhashini' && opts.endpoint && opts.apiKey) {
    const res = await fetch(opts.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: opts.apiKey,
      },
      body: JSON.stringify({
        pipelineTasks: [
          {
            taskType: 'tts',
            config: { language: { sourceLanguage: opts.lang === 'ta' ? 'ta' : 'en' }, gender: 'female' },
          },
        ],
        inputData: { input: [{ source: clean }] },
      }),
    });
    return { ok: res.ok, mode: 'bhashini' };
  }

  if (opts.provider === 'sarvam' && opts.endpoint && opts.apiKey) {
    const res = await fetch(opts.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': opts.apiKey,
      },
      body: JSON.stringify({
        inputs: [clean],
        target_language_code: opts.lang === 'ta' ? 'ta-IN' : 'en-IN',
        speaker: 'meera',
      }),
    });
    return { ok: res.ok, mode: 'sarvam' };
  }

  // Offline fallback via Web Speech API
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = opts.lang === 'ta' ? 'ta-IN' : 'en-IN';
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
    return { ok: true, mode: 'offline-speech' };
  }

  return { ok: false, mode: 'offline-speech', note: 'SpeechSynthesis unavailable in this environment' };
}
