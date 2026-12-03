import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, Clock, RotateCcw } from 'lucide-react';

type SourceZoneId = 'America/New_York' | 'America/Chicago' | 'America/Los_Angeles' | 'UTC';

const SOURCE_ZONES: Array<{ id: SourceZoneId; label: string; short: string }> = [
  { id: 'America/New_York', label: 'US Eastern (EST/EDT)', short: 'US EST' },
  { id: 'America/Chicago', label: 'US Central (CST/CDT)', short: 'US CST' },
  { id: 'America/Los_Angeles', label: 'US Pacific (PST/PDT)', short: 'US PST' },
  { id: 'UTC', label: 'Naval Zulu (UTC)', short: 'ZULU' },
];

function formatClock(date: Date, timeZone?: string, withSeconds = true): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {}),
    hour12: false,
  }).format(date);
}

function formatDateTimeFull(date: Date, timeZone: string): { time: string; dateStr: string } {
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  const time24 = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  const dateStr = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(date);
  return { time: `${time24} (${time})`, dateStr };
}

/**
 * Convert a wall-clock date+time in a given IANA timezone into an exact UTC Date object.
 */
function zonedWallTimeToDate(dateStr: string, timeStr: string, timeZone: string): Date | null {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  if (![y, m, d, hh, mm].every(Number.isFinite)) return null;

  const targetUtcGuess = Date.UTC(y, m - 1, d, hh, mm, 0);
  const guessDate = new Date(targetUtcGuess);

  // Measure timezone offset at this instant by formatting in target timezone
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(guessDate);

  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const renderedAsUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );

  const offsetMs = renderedAsUtc - targetUtcGuess;
  return new Date(targetUtcGuess - offsetMs);
}

function getTodayDateInZone(timeZone: string): { date: string; time: string } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
}

interface MarineClockBarProps {
  defaultOpenConverter?: boolean;
}

export const MarineClockBar: React.FC<MarineClockBarProps> = ({
  defaultOpenConverter = false,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [showConverter, setShowConverter] = useState(defaultOpenConverter);
  const [sourceZone, setSourceZone] = useState<SourceZoneId>('America/New_York');
  const [inputDate, setInputDate] = useState<string>(() => getTodayDateInZone('America/New_York').date);
  const [inputTime, setInputTime] = useState<string>(() => getTodayDateInZone('America/New_York').time);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleZoneChange = (zone: SourceZoneId) => {
    setSourceZone(zone);
  };

  const handleResetNow = () => {
    const current = getTodayDateInZone(sourceZone);
    setInputDate(current.date);
    setInputTime(current.time);
  };

  const converted = useMemo(() => {
    const instant = zonedWallTimeToDate(inputDate, inputTime, sourceZone);
    if (!instant) return null;
    const ist = formatDateTimeFull(instant, 'Asia/Kolkata');
    const zulu = formatDateTimeFull(instant, 'UTC');
    const sourceFormatted = formatDateTimeFull(instant, sourceZone);
    return { ist, zulu, sourceFormatted };
  }, [inputDate, inputTime, sourceZone]);

  return (
    <section
      aria-label="Multi-Region Marine Time and US to IST Converter"
      className="rounded-2xl border border-[#CBD8E4] dark:border-[#17D1D8]/25 bg-white dark:bg-[#0B2038] shadow-sm overflow-hidden"
    >
      {/* Live Synced Multi-Region Clock Strip */}
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 bg-[#F7FAFD] dark:bg-[#081A2E]">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#0A7B83] dark:text-[#17D1D8] shrink-0" />
            <span className="text-xs font-bold text-[#07192E] dark:text-[#EAF4FA]">
              Marine Clocks
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[#4C647B] dark:text-[#8EB0CA] font-medium">Local</span>
              <span className="font-mono font-bold text-[#07192E] dark:text-white">
                {formatClock(now)}
              </span>
            </div>

            <span className="text-[#CBD8E4] dark:text-[#234366]" aria-hidden="true">/</span>

            <div className="flex items-baseline gap-1.5">
              <span className="text-[#0A7B83] dark:text-[#17D1D8] font-semibold">IST (UTC+5:30)</span>
              <span className="font-mono font-bold text-[#07192E] dark:text-[#17D1D8]">
                {formatClock(now, 'Asia/Kolkata')}
              </span>
            </div>

            <span className="text-[#CBD8E4] dark:text-[#234366]" aria-hidden="true">/</span>

            <div className="flex items-baseline gap-1.5">
              <span className="text-[#9A6710] dark:text-[#E5B358] font-semibold">Zulu (UTC)</span>
              <span className="font-mono font-bold text-[#07192E] dark:text-[#E5B358]">
                {formatClock(now, 'UTC')}Z
              </span>
            </div>

            <span className="hidden md:inline text-[#CBD8E4] dark:text-[#234366]" aria-hidden="true">/</span>

            <div className="hidden md:flex items-baseline gap-1.5">
              <span className="text-[#4C647B] dark:text-[#8EB0CA] font-medium">US EST</span>
              <span className="font-mono font-semibold text-[#07192E] dark:text-[#D1E5F5]">
                {formatClock(now, 'America/New_York', false)}
              </span>
            </div>

            <span className="hidden xl:inline text-[#CBD8E4] dark:text-[#234366]" aria-hidden="true">/</span>

            <div className="hidden xl:flex items-baseline gap-1.5">
              <span className="text-[#4C647B] dark:text-[#8EB0CA] font-medium">US PST</span>
              <span className="font-mono font-semibold text-[#07192E] dark:text-[#D1E5F5]">
                {formatClock(now, 'America/Los_Angeles', false)}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowConverter((v) => !v)}
          className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
            showConverter
              ? 'bg-[#07192E] text-white dark:bg-[#17D1D8] dark:text-[#07192E]'
              : 'bg-white text-[#07192E] border border-[#CBD8E4] hover:border-[#0A7B83] dark:bg-[#0D2542] dark:text-[#17D1D8] dark:border-[#17D1D8]/35'
          }`}
        >
          <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
          US Time to IST Converter
        </button>
      </div>

      {/* Interactive US / UTC -> IST & Naval Zulu Converter */}
      {showConverter && (
        <div className="p-4 border-t border-[#DCE6F0] dark:border-[#17D1D8]/20 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="sg-source-tz"
                className="block text-xs font-semibold text-[#314E69] dark:text-[#9BC0DB] mb-1.5"
              >
                Bulletin Source Zone
              </label>
              <select
                id="sg-source-tz"
                value={sourceZone}
                onChange={(e) => handleZoneChange(e.target.value as SourceZoneId)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD8E4] dark:border-[#1E3F66] bg-[#F8FBFE] dark:bg-[#07192E] text-sm font-medium text-[#07192E] dark:text-[#EAF4FA] focus:outline-none focus:ring-2 focus:ring-[#17D1D8]"
              >
                {SOURCE_ZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sg-source-date"
                className="block text-xs font-semibold text-[#314E69] dark:text-[#9BC0DB] mb-1.5"
              >
                Date
              </label>
              <input
                id="sg-source-date"
                type="date"
                value={inputDate}
                onChange={(e) => setInputDate(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD8E4] dark:border-[#1E3F66] bg-[#F8FBFE] dark:bg-[#07192E] text-sm font-mono text-[#07192E] dark:text-[#EAF4FA] focus:outline-none focus:ring-2 focus:ring-[#17D1D8]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="sg-source-time"
                  className="text-xs font-semibold text-[#314E69] dark:text-[#9BC0DB]"
                >
                  Time (24h)
                </label>
                <button
                  type="button"
                  onClick={handleResetNow}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0A7B83] dark:text-[#17D1D8] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Now
                </button>
              </div>
              <input
                id="sg-source-time"
                type="time"
                value={inputTime}
                onChange={(e) => setInputTime(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD8E4] dark:border-[#1E3F66] bg-[#F8FBFE] dark:bg-[#07192E] text-sm font-mono text-[#07192E] dark:text-[#EAF4FA] focus:outline-none focus:ring-2 focus:ring-[#17D1D8]"
              />
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[#EEF8FA] dark:bg-[#081A2E] border border-[#BFE6EB] dark:border-[#17D1D8]/35">
              <div className="text-xs font-semibold text-[#0A7B83] dark:text-[#17D1D8]">
                Indian Standard Time (IST · UTC+5:30)
              </div>
              <div className="mt-1 text-base font-mono font-bold text-[#07192E] dark:text-white">
                {converted ? converted.ist.time : '--:--'}
              </div>
              <div className="text-xs font-mono text-[#4C647B] dark:text-[#97B8D2]">
                {converted ? converted.ist.dateStr : ''}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#FDF8EC] dark:bg-[#081A2E] border border-[#EED9AA] dark:border-[#E5B358]/35">
              <div className="text-xs font-semibold text-[#9A6710] dark:text-[#E5B358]">
                Maritime Zulu Time (UTC)
              </div>
              <div className="mt-1 text-base font-mono font-bold text-[#07192E] dark:text-white">
                {converted ? `${converted.zulu.time} Z` : '--:-- Z'}
              </div>
              <div className="text-xs font-mono text-[#4C647B] dark:text-[#97B8D2]">
                {converted ? converted.zulu.dateStr : ''}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
