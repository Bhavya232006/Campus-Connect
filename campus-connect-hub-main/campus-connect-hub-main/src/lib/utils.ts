import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Indian Standard Time (IST) Timezone Utilities
// IST is Asia/Kolkata (UTC+5:30)

const IST_TIMEZONE = 'Asia/Kolkata';
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function getISTDateParts() {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'long',
    hour12: false,
  });

  const parts = formatter.formatToParts(now).reduce((acc, part) => {
    if (part.type !== 'literal') {
      acc[part.type] = part.value;
    }
    return acc;
  }, {} as Record<string, string>);

  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
    second: parts.second,
    weekday: parts.weekday,
  };
}

export function getCurrentDateIST(): Date {
  const { year, month, day, hour, minute, second } = getISTDateParts();
  return new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}+05:30`);
}

export function getTodayDayOfWeekIST(): number {
  const { weekday } = getISTDateParts();
  return WEEKDAYS.indexOf(weekday || 'Sunday');
}

export function getCurrentTimeIST(): Date {
  return getCurrentDateIST();
}

export function getISTDateString(): string {
  const { year, month, day, hour, minute, second } = getISTDateParts();
  return `${year}-${month}-${day}T${hour}:${minute}:${second}+05:30`;
}

export function getISTDateOnlyString(): string {
  const { year, month, day } = getISTDateParts();
  return `${year}-${month}-${day}`;
}
