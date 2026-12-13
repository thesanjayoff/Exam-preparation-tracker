import { describe, expect, it } from 'vitest';
import {
  fromTamilNumerals,
  matchesBilingualQuery,
  romanizeTamil,
  stemTamilWord,
  toTamilNumerals,
  transliterateToTamil,
} from '../tamil';

describe('Tamil Unicode, stemming, transliteration & bilingual search', () => {
  it('transliterates common phonetic Tanglish inputs to Tamil Unicode', () => {
    expect(transliterateToTamil('tamizh')).toBe('தமிழ்');
    expect(transliterateToTamil('kalvi')).toBe('கல்வி');
    expect(transliterateToTamil('aRivu')).toBe('அறிவு');
  });

  it('stems common Tamil case/plural suffixes', () => {
    expect(stemTamilWord('உரிமைகள்')).toBe('உரிமை');
    expect(stemTamilWord('தமிழ்நாட்டில்')).toBe('தமிழ்நாட்ட');
  });

  it('matches bilingual queries in Tamil, English, and phonetic romanization', () => {
    const candidates = ['Sangam Literature & Thirukkural', 'சங்க இலக்கியம் & திருக்குறள்'];
    expect(matchesBilingualQuery('திருக்', candidates)).toBe(true);
    expect(matchesBilingualQuery('sangam', candidates)).toBe(true);
    expect(matchesBilingualQuery('thirukkural', candidates)).toBe(true);
    expect(matchesBilingualQuery('இலக்கியங்கள்', candidates)).toBe(true);
    expect(matchesBilingualQuery('thermodynamics', candidates)).toBe(false);
  });

  it('converts Arabic and Tamil numerals cleanly in mixed scripts', () => {
    expect(toTamilNumerals('அலகு 25')).toBe('அலகு ௨௫');
    expect(fromTamilNumerals('அலகு ௨௫')).toBe('அலகு 25');
    expect(romanizeTamil('தமிழ்')).toContain('thamizh');
  });
});
