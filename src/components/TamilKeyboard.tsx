import React, { useState } from 'react';
import { transliterateToTamil } from '../lib/tamil';
import type { AppLanguage } from '../config/app';

interface TamilKeyboardProps {
  onInsert: (tamilText: string) => void;
  lang: AppLanguage;
}

const QUICK_TAMIL_KEYS = ['அ', 'ஆ', 'இ', 'உ', 'எ', 'க', 'ச', 'த', 'ந', 'ப', 'ம', 'ய', 'ர', 'ல', 'வ', 'ழ', 'ள', 'ற', 'ன', '்', 'ா', 'ி', 'ு', 'ெ', 'ை'];

export const TamilKeyboard: React.FC<TamilKeyboardProps> = ({ onInsert, lang }) => {
  const [phonetic, setPhonetic] = useState('');
  const preview = transliterateToTamil(phonetic);

  return (
    <div className="card-box" aria-label={lang === 'ta' ? 'தமிழ் ஒலிப்பு விசைப்பலகை' : 'Tamil Phonetic Keyboard'}>
      <div className="field" style={{ marginBottom: 8 }}>
        <label htmlFor="tamil-phonetic-input">
          {lang === 'ta' ? 'தங்கிலீஷ் -> தமிழ் (உதா: thirukkural)' : 'Phonetic Tamil Input (e.g. thirukkural)'}
        </label>
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            id="tamil-phonetic-input"
            type="text"
            className="input"
            value={phonetic}
            onChange={(e) => setPhonetic(e.target.value)}
            placeholder="tamizh / arivu / kalvi..."
            autocorrect="off"
            autoCapitalize="none"
            spellCheck={false}
          />
          <button
            type="button"
            className="btn-primary"
            style={{ flex: '0 0 auto' }}
            onClick={() => {
              if (preview) {
                onInsert(preview);
                setPhonetic('');
              }
            }}
          >
            {lang === 'ta' ? 'சேர்' : 'Insert'}
          </button>
        </div>
        {preview && (
          <div className="mono" style={{ fontSize: 13, color: 'var(--green)', marginTop: 4 }}>
            → {preview}
          </div>
        )}
      </div>
      <div className="chip-row" style={{ marginBottom: 0 }}>
        {QUICK_TAMIL_KEYS.map((ch) => (
          <button
            key={ch}
            type="button"
            className="btn-ghost"
            style={{ minHeight: 34, padding: '0 8px', fontSize: 13 }}
            onClick={() => onInsert(ch)}
          >
            {ch}
          </button>
        ))}
      </div>
    </div>
  );
};
