/**
 * Nepali Bikram Sambat (BS) date utility
 * High-precision converter and formatter for Karobar 1:1 fidelity
 * Based on authentic Nepal Panchang calendar data (BS 2080–2090)
 */

export interface NepaliDate {
  year: number;
  month: number; // 1-12
  day: number; // 1-32
  monthName: string;
  monthShort: string;
}

export const NEPALI_MONTHS = [
  { name: 'Baisakh', short: 'Bai' },
  { name: 'Jestha', short: 'Jes' },
  { name: 'Ashadh', short: 'Ash' },
  { name: 'Shrawan', short: 'Shr' },
  { name: 'Bhadra', short: 'Bha' },
  { name: 'Ashwin', short: 'Ash' },
  { name: 'Kartik', short: 'Kar' },
  { name: 'Mangsir', short: 'Man' },
  { name: 'Poush', short: 'Pou' },
  { name: 'Magh', short: 'Mag' },
  { name: 'Falgun', short: 'Fal' },
  { name: 'Chaitra', short: 'Cha' },
];

/** Formats a Date or epoch ms as local YYYY-MM-DD (avoids UTC yesterday shift in UTC+5:45 Nepal time). */
export function formatLocalYmd(input: Date | number = new Date()): string {
  const d = input instanceof Date ? input : new Date(input);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Parses YYYY-MM-DD in local time at the current time-of-day (or exact timestamp if non-YMD). */
export function parseLocalDateTimestamp(dateStr: string, now = new Date()): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateStr || '').trim());
  if (match) {
    const [, y, m, d] = match;
    return new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      now.getHours(),
      now.getMinutes(),
      now.getSeconds(),
      now.getMilliseconds()
    ).getTime();
  }
  const parsed = new Date(dateStr).getTime();
  return Number.isFinite(parsed) ? parsed : now.getTime();
}

/**
 * Authentic Bikram Sambat days per month for BS 2080 - 2090
 * Source: Official Nepal Calendar Determination Committee (Nepal Panchanga Nirnayak Bikas Samiti)
 */
export const BS_MONTH_DAYS: Record<number, number[]> = {
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2085: [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2086: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2087: [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30],
  2088: [30, 31, 32, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2089: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2090: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
};

/**
 * Returns exact number of days in a given Bikram Sambat year and month (1-12)
 */
export function getDaysInBsMonth(year: number, month: number): number {
  if (month < 1 || month > 12) return 30;
  return BS_MONTH_DAYS[year]?.[month - 1] ?? 30;
}

/**
 * Converts a Gregorian date (AD) to Bikram Sambat (BS)
 * Uses high-precision anchor calibration aligned with Nepal Government calendar:
 * 2080-01-01 BS = 2023-04-14 AD
 */
export function getNepaliDate(date: Date = new Date()): NepaliDate {
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const anchor = new Date(2023, 3, 14); // 2080 Baisakh 01
  let diffDays = Math.round((target.getTime() - anchor.getTime()) / (1000 * 60 * 60 * 24));

  let curYear = 2080;
  let curMonth = 1;
  let curDay = 1;

  if (diffDays >= 0) {
    while (diffDays > 0) {
      const monthDays = getDaysInBsMonth(curYear, curMonth);
      if (diffDays >= monthDays) {
        diffDays -= monthDays;
        curMonth++;
        if (curMonth > 12) {
          curMonth = 1;
          curYear++;
        }
      } else {
        curDay += diffDays;
        diffDays = 0;
      }
    }
  } else {
    while (diffDays < 0) {
      curMonth--;
      if (curMonth < 1) {
        curMonth = 12;
        curYear--;
      }
      const monthDays = getDaysInBsMonth(curYear, curMonth);
      if (Math.abs(diffDays) >= monthDays) {
        diffDays += monthDays;
      } else {
        curDay = monthDays + diffDays + 1;
        diffDays = 0;
      }
    }
  }

  const monthInfo = NEPALI_MONTHS[curMonth - 1] || NEPALI_MONTHS[0];

  return {
    year: curYear,
    month: curMonth,
    day: curDay,
    monthName: monthInfo.name,
    monthShort: monthInfo.short,
  };
}

/**
 * Converts a Bikram Sambat (BS) date to Gregorian Date (AD)
 */
export function bsToAd(bsYear: number, bsMonth: number, bsDay: number): Date {
  const anchorAd = new Date(2023, 3, 14); // 2080-01-01
  let daysOffset = 0;

  if (bsYear >= 2080) {
    for (let y = 2080; y < bsYear; y++) {
      const mDays = BS_MONTH_DAYS[y] || [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 30];
      daysOffset += mDays.reduce((a, b) => a + b, 0);
    }
    for (let m = 1; m < bsMonth; m++) {
      daysOffset += getDaysInBsMonth(bsYear, m);
    }
    daysOffset += (bsDay - 1);
  } else {
    for (let y = bsYear; y < 2080; y++) {
      const mDays = BS_MONTH_DAYS[y] || [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 30];
      daysOffset -= mDays.reduce((a, b) => a + b, 0);
    }
    for (let m = 1; m < bsMonth; m++) {
      daysOffset += getDaysInBsMonth(bsYear, m);
    }
    daysOffset += (bsDay - 1);
  }

  const result = new Date(anchorAd);
  result.setDate(result.getDate() + daysOffset);
  return result;
}

/**
 * Formats a date into Karobar's standard Nepali date string:
 * e.g., "2083 Kar 10"
 */
export function formatBsDate(date: Date = new Date()): string {
  const nep = getNepaliDate(date);
  const dayStr = nep.day < 10 ? `0${nep.day}` : `${nep.day}`;
  return `${nep.year} ${nep.monthShort} ${dayStr}`;
}

/**
 * Returns the Bikram Sambat date range for a given filter mode
 * e.g., for "This Month" -> "2083 Kar 01 - 2083 Kar 30" (with exact calendar month length)
 */
export function getBsRangeString(
  rangeOption: 'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'LAST_MONTH' | 'THIS_FISCAL_YEAR' | 'CUSTOM',
  startDate?: Date,
  endDate?: Date
): string {
  const today = startDate || new Date();
  const nepToday = getNepaliDate(today);

  switch (rangeOption) {
    case 'TODAY':
      return formatBsDate(today);

    case 'YESTERDAY': {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      return formatBsDate(y);
    }

    case 'THIS_WEEK': {
      const startOfWeek = new Date(today);
      startOfWeek.setDate(today.getDate() - today.getDay());
      return `${formatBsDate(startOfWeek)} - ${formatBsDate(today)}`;
    }

    case 'THIS_MONTH': {
      const lastDay = getDaysInBsMonth(nepToday.year, nepToday.month);
      const lastDayStr = lastDay < 10 ? `0${lastDay}` : `${lastDay}`;
      return `${nepToday.year} ${nepToday.monthShort} 01 - ${nepToday.year} ${nepToday.monthShort} ${lastDayStr}`;
    }

    case 'LAST_MONTH': {
      let prevMonth = nepToday.month - 1;
      let prevYear = nepToday.year;
      if (prevMonth < 1) {
        prevMonth = 12;
        prevYear -= 1;
      }
      const mInfo = NEPALI_MONTHS[prevMonth - 1];
      const lastDay = getDaysInBsMonth(prevYear, prevMonth);
      const lastDayStr = lastDay < 10 ? `0${lastDay}` : `${lastDay}`;
      return `${prevYear} ${mInfo.short} 01 - ${prevYear} ${mInfo.short} ${lastDayStr}`;
    }

    case 'THIS_FISCAL_YEAR': {
      let startYear = nepToday.year;
      let endYear = nepToday.year + 1;
      if (nepToday.month < 4) {
        startYear = nepToday.year - 1;
        endYear = nepToday.year;
      }
      const ashadhDays = getDaysInBsMonth(endYear, 3);
      const ashadhDaysStr = ashadhDays < 10 ? `0${ashadhDays}` : `${ashadhDays}`;
      return `${startYear} Shr 01 - ${endYear} Ash ${ashadhDaysStr}`;
    }

    case 'CUSTOM':
      if (startDate && endDate) {
        return `${formatBsDate(startDate)} - ${formatBsDate(endDate)}`;
      }
      return `${nepToday.year} ${nepToday.monthShort} 01 - ${nepToday.year} ${nepToday.monthShort} ${getDaysInBsMonth(nepToday.year, nepToday.month)}`;

    default:
      return `${nepToday.year} ${nepToday.monthShort} 01 - ${nepToday.year} ${nepToday.monthShort} ${getDaysInBsMonth(nepToday.year, nepToday.month)}`;
  }
}
