// التاريخ والوقت بتوقيت بغداد (الموصل)
import { config } from './config.js';

export function localParts(date = new Date(), timeZone = config.timeZone) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  });
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  return { year: Number(p.year), month: p.month, day: p.day, hour: Number(p.hour), ymd: `${p.year}-${p.month}-${p.day}`, md: `${p.month}-${p.day}` };
}

const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

// أعياد الميلاد اللي تنحسب اليوم (29 شباط يحتفل بيه يوم 28 بالسنين العادية)
export function birthdayKeysFor(date = new Date()) {
  const { year, md } = localParts(date);
  const keys = [md];
  if (md === '02-28' && !isLeap(year)) keys.push('02-29');
  return keys;
}

export const daysAgoIso = (days, from = Date.now()) => new Date(from - days * 86400000).toISOString();

// يتحقق من تاريخ الميلاد ويرجعه بصيغة MM-DD أو null
export function normalizeBirthday(input) {
  if (!input) return null;
  const m = String(input).trim().match(/^(?:\d{4}-)?(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  const month = Number(m[1]); const day = Number(m[2]);
  const maxDay = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (!maxDay || day < 1 || day > maxDay) return null;
  return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
