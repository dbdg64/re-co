/** Cairo-local date helpers. Orders are stored in UTC but the café lives in Cairo. */
const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Africa/Cairo',
  hour12: false,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  weekday: 'short'
});

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface CairoParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  /** 0 = Sunday. */
  weekday: number;
  monthKey: string;
}

export function cairoParts(iso: string): CairoParts {
  const parts = formatter.formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  const month = Number(get('month'));
  return {
    year: Number(get('year')),
    month,
    day: Number(get('day')),
    hour: Number(get('hour')) % 24,
    weekday: Math.max(0, WEEKDAYS.indexOf(get('weekday'))),
    monthKey: `${get('year')}-${String(month).padStart(2, '0')}`
  };
}

/** Cairo's offset from UTC at a given instant, in milliseconds. */
function cairoOffsetMs(date: Date): number {
  const parts = formatter.formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour') % 24,
    get('minute'),
    get('second')
  );
  return asUtc - date.getTime();
}

/** UTC instants covering a Cairo calendar month, e.g. `2026-12`. */
export function cairoMonthRange(month: string): { start: string; end: string } {
  const [year, monthNumber] = month.split('-').map(Number);
  const startGuess = new Date(Date.UTC(year, monthNumber - 1, 1));
  const endGuess = new Date(Date.UTC(year, monthNumber, 1));
  return {
    start: new Date(startGuess.getTime() - cairoOffsetMs(startGuess)).toISOString(),
    end: new Date(endGuess.getTime() - cairoOffsetMs(endGuess)).toISOString()
  };
}

export function shiftMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
