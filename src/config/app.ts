/**
 * Single source of truth for application identity & guardrails.
 * Rename the application anywhere by updating APP_CONFIG.
 */
export const APP_CONFIG = {
  id: 'thervu',
  name: {
    en: 'Thervu',
    ta: 'தேர்வு',
  },
  tagline: {
    en: 'Kind, source-verified preparation for competitive exams',
    ta: 'அதிகாரப்பூர்வ ஆதாரங்களுடன் அமைதியான போட்டித் தேர்வுத் தயாரிப்பு',
  },
  defaultLanguage: 'en' as const,
  maxDailyHoursHardCap: 12,
  defaultDailyHoursCap: 8,
  defaultContinuousBlockMinutes: 50,
  defaultBreakMinutes: 10,
  defaultLongBreakMinutes: 25,
  fsrsMinReviewsForOptimization: 100,
  defaultDesiredRetention: 0.9,
  maxImportFileBytes: 15 * 1024 * 1024, // 15 MB sandbox limit for PDFs/APKG/CSV
  maxImportParseMs: 15000,
  helplinesLastVerifiedDate: '2026-12-13',
  ai: {
    enabledByDefault: false,
    providerEnvVar: 'VITE_AI_PROVIDER',
    endpointEnvVar: 'VITE_AI_ENDPOINT',
    modelEnvVar: 'VITE_AI_MODEL',
  },
} as const;

export type AppLanguage = 'en' | 'ta';
export type AppTab = 'today' | 'syllabus' | 'cards' | 'mocks' | 'more';
