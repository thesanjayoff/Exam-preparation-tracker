import { APP_CONFIG } from '../config/app';
import type { KeyDateRecord, PlannedBlock } from '../types/domain';

function escapeIcsText(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function toIcsDate(isoDate: string): string {
  return isoDate.replace(/-/g, '');
}

/**
 * Generates an RFC 5545 compliant iCalendar (.ics) file containing
 * confirmed/pending exam key dates and scheduled study blocks.
 */
export function exportToIcs(params: {
  examName: string;
  keyDates: KeyDateRecord[];
  plannedBlocks: PlannedBlock[];
}): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${APP_CONFIG.name.en}//Exam Preparation Tracker//EN`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

  for (const kd of params.keyDates) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(kd.date)) continue;
    const dStr = toIcsDate(kd.date);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${kd.id}@${APP_CONFIG.id}`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${dStr}`,
      `SUMMARY:${escapeIcsText(`${params.examName}: ${kd.title.en}`)}`,
      `DESCRIPTION:${escapeIcsText(
        `Status: ${kd.confirmedFromOfficialNotice ? 'Confirmed from official notice' : 'Unverified — check official portal'} | Source: ${kd.source.sourceUrl}`
      )}`,
      'END:VEVENT'
    );
  }

  for (const blk of params.plannedBlocks) {
    if (blk.kind === 'rest' || !/^\d{4}-\d{2}-\d{2}$/.test(blk.date)) continue;
    const dStr = toIcsDate(blk.date);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${blk.id}@${APP_CONFIG.id}`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${dStr}T070000`,
      `DTEND:${dStr}T07${String(Math.min(59, blk.minutes)).padStart(2, '0')}00`,
      `SUMMARY:${escapeIcsText(`${APP_CONFIG.name.en}: ${blk.title.en}`)}`,
      `DESCRIPTION:${escapeIcsText(`${blk.minutes}m (${blk.kind}) — ${blk.reason.en}`)}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
