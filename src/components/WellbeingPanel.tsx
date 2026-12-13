import React from 'react';
import { APP_CONFIG, type AppLanguage } from '../config/app';
import { VERIFIED_HELPLINES } from '../data/officialExams';
import { getTranslator, pickText } from '../i18n';
import type { WellbeingConfig } from '../types/domain';

interface WellbeingPanelProps {
  lang: AppLanguage;
  wellbeing: WellbeingConfig;
  onUpdateWellbeing: (next: WellbeingConfig) => void;
}

export const WellbeingPanel: React.FC<WellbeingPanelProps> = ({
  lang,
  wellbeing,
  onUpdateWellbeing,
}) => {
  const t = getTranslator(lang);

  return (
    <section className="band">
      <div className="band-header">
        <h2 className="band-title">{t.wellbeingTitle}</h2>
      </div>

      <div className="guardrail warn-notice" role="note">
        <span>
          {lang === 'ta'
            ? 'முக்கிய அறிவிப்பு: இது மருத்துவ ஆலோசனை அல்ல. மன அழுத்தம் அல்லது அவசர நிலையில் தகுந்த நிபுணர் அல்லது கீழ்க்கண்ட அரசு உதவி எண்களை அணுகவும்.'
            : 'Notice: This app provides gentle study pacing, NOT medical advice. If you feel overwhelmed or in distress, please speak with a trusted person or verified support helpline below.'}
        </span>
      </div>

      <div className="card-box">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div className="field">
            <label htmlFor="wb-sleep">Sleep Wind-down Reminder</label>
            <input
              id="wb-sleep"
              type="time"
              className="input"
              value={wellbeing.sleepReminderTime}
              onChange={(e) =>
                onUpdateWellbeing({ ...wellbeing, sleepReminderTime: e.target.value })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="wb-break">Break Interval (min)</label>
            <input
              id="wb-break"
              type="number"
              min={20}
              max={90}
              className="input"
              value={wellbeing.breakIntervalMinutes}
              onChange={(e) =>
                onUpdateWellbeing({
                  ...wellbeing,
                  breakIntervalMinutes: Number(e.target.value) || 45,
                })
              }
            />
          </div>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <input
            type="checkbox"
            checked={wellbeing.showEncouragement}
            onChange={(e) =>
              onUpdateWellbeing({ ...wellbeing, showEncouragement: e.target.checked })
            }
          />
          <span>
            {lang === 'ta'
              ? 'விருப்ப ஊக்கச் செய்திகளைக் காட்டு (குற்ற உணர்வு இல்லாமல்)'
              : 'Show optional gentle encouraging messages (no guilt streaks)'}
          </span>
        </label>
      </div>

      <h3 className="band-sub-title" style={{ marginBottom: 8 }}>
        {lang === 'ta' ? 'சரிபார்க்கப்பட்ட மனநல உதவி எண்கள்' : 'Verified Support Helplines (India)'}
      </h3>
      <div className="weak-list">
        {VERIFIED_HELPLINES.map((h) => (
          <div key={h.id} className="card-box" style={{ marginBottom: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{pickText(h.name, lang)}</div>
            <div className="mono" style={{ fontSize: 15, color: 'var(--accent)', margin: '4px 0' }}>
              {h.number} · {pickText(h.availability, lang)}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--label)' }}>{pickText(h.notes, lang)}</div>
            <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', marginTop: 4 }}>
              Languages: {h.languages} · Verified {h.verifiedDate} (Config check:{' '}
              {APP_CONFIG.helplinesLastVerifiedDate}) ·{' '}
              <a href={h.sourceUrl} target="_blank" rel="noopener noreferrer">
                Official Source
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
