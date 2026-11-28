export interface TimezoneOption {
  value: string;
  label: string;
}

const POPULAR_TIMEZONES: TimezoneOption[] = [
  { value: 'Asia/Kolkata', label: 'Chennai / Mumbai (IST)' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'America/New_York', label: 'New York (ET)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (PT)' },
  { value: 'America/Chicago', label: 'Chicago (CT)' },
  { value: 'America/Toronto', label: 'Toronto (ET)' },
  { value: 'Europe/Paris', label: 'Paris / Berlin (CET)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { value: 'Asia/Seoul', label: 'Seoul (KST)' },
  { value: 'Asia/Singapore', label: 'Singapore (SGT)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST)' },
  { value: 'Pacific/Auckland', label: 'Auckland (NZST)' },
  { value: 'Asia/Dubai', label: 'Dubai (GST)' },
  { value: 'America/Sao_Paulo', label: 'São Paulo (BRT)' },
  { value: 'UTC', label: 'UTC' },
];

export function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getTimezoneOptions(): TimezoneOption[] {
  const browserTz = getBrowserTimezone();
  const list = [...POPULAR_TIMEZONES];

  if (!list.some((item) => item.value === browserTz)) {
    list.unshift({ value: browserTz, label: `${shortCityName(browserTz)} (local)` });
  }

  try {
    const intlAny = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
    if (typeof intlAny.supportedValuesOf === 'function') {
      const all = intlAny.supportedValuesOf('timeZone');
      const seen = new Set(list.map((i) => i.value));
      for (const tz of all) {
        if (!seen.has(tz)) {
          list.push({ value: tz, label: tz.replace(/_/g, ' ') });
        }
      }
    }
  } catch {
    // fallback to popular list
  }

  return list;
}

export function shortCityName(timezone: string): string {
  const parts = timezone.split('/');
  return (parts[parts.length - 1] || timezone).replace(/_/g, ' ');
}

export function formatTimeInZone(date: Date, timezone: string, use24h = false): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: !use24h,
    })
      .format(date)
      .toLowerCase();
  } catch {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).toLowerCase();
  }
}

export function formatDayInZone(date: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
      .format(date)
      .toLowerCase();
  } catch {
    return '';
  }
}

export function getHourInZone(date: Date, timezone: string): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      hour12: false,
    }).formatToParts(date);
    const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '12';
    const hour = parseInt(hourStr, 10);
    return Number.isNaN(hour) ? 12 : hour % 24;
  } catch {
    return date.getHours();
  }
}

export function getTimeOfDayPeriod(hour: number): 'day' | 'golden' | 'night' {
  if (hour >= 17 && hour <= 19) return 'golden';
  if (hour >= 20 || hour < 6) return 'night';
  return 'day';
}

export function getTimezoneOffsetMinutes(date: Date, timezone: string): number {
  try {
    const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
    const tzDate = new Date(date.toLocaleString('en-US', { timeZone: timezone }));
    return Math.round((tzDate.getTime() - utcDate.getTime()) / 60000);
  } catch {
    return 0;
  }
}

export function formatOffsetDiff(date: Date, targetTz: string, baseTz: string): string {
  const diffMin = getTimezoneOffsetMinutes(date, targetTz) - getTimezoneOffsetMinutes(date, baseTz);
  if (diffMin === 0) return 'same time';
  const sign = diffMin > 0 ? '+' : '-';
  const abs = Math.abs(diffMin);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (m === 0) return `${sign}${h}h`;
  return `${sign}${h}h ${m}m`;
}
