const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export function formatBaht(amount: number): string {
  return new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatBahtCompact(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `${(amount / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}k`;
  }
  return amount.toFixed(0);
}

/** Formats YYYY-MM-DD as Thai Buddhist Era date: 10 ธ.ค. 69 */
export function formatThaiDateShort(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate || '-';
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11) return isoDate;
  const beShort = String((year + 543) % 100).padStart(2, '0');
  return `${day} ${THAI_MONTHS_SHORT[monthIdx]} ${beShort}`;
}

/** Formats YYYY-MM-DD as compact day + Thai short month: 10 ธ.ค. */
export function formatThaiDayMonth(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate || '-';
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11) return isoDate;
  return `${day} ${THAI_MONTHS_SHORT[monthIdx]}`;
}

/** Formats YYYY-MM-DD as full Thai date: 10 ธันวาคม 2569 */
export function formatThaiDateFull(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate || '-';
  const yearBE = Number(match[1]) + 543;
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11) return isoDate;
  return `${day} ${THAI_MONTHS_FULL[monthIdx]} ${yearBE}`;
}

/** Formats YYYY-MM-DD as DD/MM/YYYY (พ.ศ.) for Excel and formal tables */
export function formatThaiDateNumeric(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate || '-';
  const yearBE = Number(match[1]) + 543;
  return `${match[3]}/${match[2]}/${yearBE}`;
}

/** Formats YYYY-MM as "ธ.ค. 69" or full "ธันวาคม 2569" */
export function formatThaiMonth(yearMonth: string, full = false): string {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return yearMonth;
  const yearBE = Number(match[1]) + 543;
  const monthIdx = Number(match[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return yearMonth;
  if (full) {
    return `${THAI_MONTHS_FULL[monthIdx]} ${yearBE}`;
  }
  const beShort = String(yearBE % 100).padStart(2, '0');
  return `${THAI_MONTHS_SHORT[monthIdx]} ${beShort}`;
}

/** Returns the Monday ISO date (YYYY-MM-DD) for the week containing isoDate */
export function getWeekStartIso(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const dayOfWeek = d.getUTCDay(); // 0=Sun .. 6=Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  d.setUTCDate(d.getUTCDate() + diffToMonday);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Formats a week starting Monday ISO date into short or full Thai range */
export function formatThaiWeekRange(weekStartIso: string, full = false): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(weekStartIso);
  if (!match) return weekStartIso;
  const start = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);

  const sDay = start.getUTCDate();
  const sMonth = start.getUTCMonth();
  const eDay = end.getUTCDate();
  const eMonth = end.getUTCMonth();
  const eYearBE = end.getUTCFullYear() + 543;

  if (full) {
    if (sMonth === eMonth) {
      return `สัปดาห์ ${sDay}–${eDay} ${THAI_MONTHS_SHORT[eMonth]} ${eYearBE}`;
    }
    return `สัปดาห์ ${sDay} ${THAI_MONTHS_SHORT[sMonth]} – ${eDay} ${THAI_MONTHS_SHORT[eMonth]} ${eYearBE}`;
  }

  if (sMonth === eMonth) {
    return `${sDay}-${eDay} ${THAI_MONTHS_SHORT[eMonth]}`;
  }
  return `${sDay}${THAI_MONTHS_SHORT[sMonth]}-${eDay}${THAI_MONTHS_SHORT[eMonth]}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function normalizeDateInput(raw: string): string {
  const trimmed = (raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const year = Number(trimmed.slice(0, 4));
    if (year >= 2400) {
      return `${year - 543}${trimmed.slice(4)}`;
    }
    return trimmed;
  }
  return getTodayIsoDate();
}

export function normalizeTimeInput(raw: string): string {
  const match = /(\d{1,2})[:.](\d{2})/.exec(raw || '');
  if (!match) return getCurrentTimeHHMM();
  const hh = String(Math.min(23, Math.max(0, Number(match[1])))).padStart(2, '0');
  const mm = String(Math.min(59, Math.max(0, Number(match[2])))).padStart(2, '0');
  return `${hh}:${mm}`;
}
