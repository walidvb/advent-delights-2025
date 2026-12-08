import type { Bar, CalendarAnalytics } from '@/lib/analytics';
import type { PlayStart } from '@/lib/track';

export const card =
  'flex flex-col gap-3 rounded-2xl border border-white/70 bg-white/95 p-5 shadow-[0_1px_2px_rgba(0,0,0,.04),0_8px_24px_rgba(0,0,0,.06)]';
export const heading = 'font-mono text-[11px] uppercase tracking-wide text-zinc-400';

export const SOURCE_NAMES: Record<string, string> = {
  instagram: 'Instagram',
  threads: 'Threads',
  facebook: 'Facebook',
  google: 'Google',
  x: 'X',
  whatsapp: 'WhatsApp',
  linktree: 'Linktree',
  home: 'Advent Delights home page',
  direct: 'Direct or messaging apps',
};

const HOW_NAMES: Record<PlayStart, string> = {
  click: 'Pressed play',
  open: 'Opened the door',
  skip: 'Next / previous',
  auto: 'Auto-advance',
};

/**
 * What viewers did on the Calendar, from the built-in analytics. Shown to
 * whoever can open the Calendar's dashboard: its Curator and Admins.
 */
export function Analytics({
  stats,
  selfFilled,
  submissions,
}: {
  stats: CalendarAnalytics;
  selfFilled: boolean;
  /** How many Days have a Submission, for the Submit link's funnel. */
  submissions: number;
}) {
  if (stats.visitors === 0 && stats.submitVisitors === 0) {
    return (
      <section className={card}>
        <span className={heading}>Analytics</span>
        <p className="text-sm text-zinc-600">No visits yet. Numbers appear here once people open the calendar link.</p>
      </section>
    );
  }

  const tiles: [string, number | string][] = [
    ['Visitors', stats.visitors],
    ['Page views', stats.views],
    ['Doors opened', stats.opens],
    ['Plays', stats.plays],
    ['Opened late', stats.opens ? `${Math.round((stats.lateOpens / stats.opens) * 100)}%` : '–'],
    ['Link clicks', stats.outbound],
  ];
  if (!selfFilled) tiles.push(['Submit link → claimed', `${stats.submitVisitors} → ${submissions}`]);

  return (
    <section className="flex flex-col gap-4">
      <div className={card}>
        <span className={heading}>Analytics</span>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          {tiles.map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5">
              <dt className="text-xs text-zinc-500">{label}</dt>
              <dd className="text-2xl font-light tabular-nums text-zinc-900">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-zinc-500">
          No cookies, nothing personal kept. A visitor is anyone who opened this calendar, or one of
          its doors on the home page, counted once per date: someone who comes back on three dates
          counts three times. Page views are visits to the calendar&apos;s own page. Nothing you or an Admin do while signed in is counted.
          A door counts as opened once per browser, the first time.
          &ldquo;Opened late&rdquo; is doors opened after the date they revealed on.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${card} lg:col-span-2`}>
          <span className={heading}>Visitors per date</span>
          <Columns
            bars={stats.byDate.map((b) => ({ ...b, label: shortDate(b.label) }))}
            unit="visitors"
          />
        </div>

        <div className={card}>
          <span className={heading}>Where visitors came from</span>
          <Rows bars={stats.sources.map((b) => ({ ...b, label: SOURCE_NAMES[b.label] ?? b.label }))} />
          <p className="text-xs text-zinc-500">
            Instagram, Threads and Facebook are recognised by their in-app browser. Someone who copies
            the link into another browser, or gets it in a message, shows as direct.
          </p>
        </div>

        <div className={card}>
          <span className={heading}>How plays started</span>
          <Rows bars={stats.playHow.map((b) => ({ ...b, label: HOW_NAMES[b.label as PlayStart] ?? b.label }))} />
        </div>

        <div className={`${card} lg:col-span-2`}>
          <span className={heading}>Doors opened and plays, per Day</span>
          <DayColumns days={stats.days} />
        </div>

        <div className={card}>
          <span className={heading}>Time of day (visitor&apos;s own clock)</span>
          <Columns bars={stats.hours.map((b) => ({ ...b, label: `${b.label}:00` }))} unit="visitors" everyNth={6} />
        </div>

        <div className={card}>
          <span className={heading}>Devices and countries</span>
          <Rows bars={stats.devices} />
          <Rows bars={stats.countries} />
        </div>
      </div>
    </section>
  );
}

/** "2026-12-08" as "Dec 8". */
export function shortDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** Vertical bars, one per label, oldest or lowest first. */
export function Columns({ bars, unit, everyNth = 1 }: { bars: Bar[]; unit: string; everyNth?: number }) {
  const max = Math.max(1, ...bars.map((b) => b.count));
  const labelEvery = Math.max(everyNth, Math.ceil(bars.length / 12));
  return (
    <div className="flex flex-col gap-1">
      <div className="flex h-32 items-end gap-0.5">
        {bars.map((b) => (
          <div
            key={b.label}
            title={`${b.label}: ${b.count} ${unit}`}
            className="group flex h-full flex-1 items-end"
          >
            <div
              className="w-full rounded-t-[4px] bg-zinc-800 group-hover:bg-zinc-600"
              style={{ height: `${(b.count / max) * 100}%`, minHeight: b.count ? 2 : 0 }}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-0.5 text-[10px] text-zinc-400">
        {bars.map((b, i) => (
          <span key={b.label} className="flex-1 overflow-visible whitespace-nowrap">
            {i % labelEvery === 0 ? b.label : ''}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Horizontal bars, largest first, each labelled with its count. */
export function Rows({ bars }: { bars: Bar[] }) {
  if (bars.length === 0) return <p className="text-sm text-zinc-500">Nothing yet.</p>;
  const max = Math.max(1, ...bars.map((b) => b.count));
  return (
    <ul className="flex flex-col gap-1.5">
      {bars.map((b) => (
        <li key={b.label} className="grid grid-cols-[minmax(0,10rem)_1fr_2.5rem] items-center gap-2 text-sm">
          <span className="truncate text-zinc-700">{b.label || 'unknown'}</span>
          <span className="h-2.5 rounded-r-[4px] bg-zinc-800" style={{ width: `${(b.count / max) * 100}%` }} />
          <span className="text-right tabular-nums text-zinc-500">{b.count}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Per Day: doors opened, beside plays split into those someone chose and
 * those that came on next.
 */
function DayColumns({ days }: { days: CalendarAnalytics['days'] }) {
  if (days.length === 0) return <p className="text-sm text-zinc-500">No doors opened yet.</p>;
  const last = Math.max(...days.map((d) => d.day));
  const byDay = new Map(days.map((d) => [d.day, d]));
  const all = Array.from({ length: last }, (_, i) => byDay.get(i + 1) ?? { day: i + 1, opens: 0, chosen: 0, auto: 0 });
  const max = Math.max(1, ...all.map((d) => Math.max(d.opens, d.chosen + d.auto)));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-4 text-xs text-zinc-600">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm border-[1.5px] border-zinc-500" /> Door opened
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-zinc-800" /> Chosen (play button or door)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-zinc-400" /> Came on next (skip or auto)
        </span>
      </div>
      <div className="flex h-36 items-end gap-1">
        {all.map((d) => (
          <div
            key={d.day}
            title={`Day ${d.day}: door opened ${d.opens} times, ${d.chosen} plays chosen, ${d.auto} came on next`}
            className="flex h-full flex-1 items-end gap-[2px] hover:opacity-80"
          >
            <div
              className="flex-1 rounded-t-[4px] border-[1.5px] border-b-0 border-zinc-500"
              style={{ height: `${(d.opens / max) * 100}%`, visibility: d.opens ? 'visible' : 'hidden' }}
            />
            <div className="flex h-full flex-1 flex-col justify-end gap-[2px]">
              {d.auto > 0 && (
                <div className="w-full rounded-t-[4px] bg-zinc-400" style={{ height: `${(d.auto / max) * 100}%` }} />
              )}
              {d.chosen > 0 && (
                <div
                  className={`w-full bg-zinc-800 ${d.auto > 0 ? '' : 'rounded-t-[4px]'}`}
                  style={{ height: `${(d.chosen / max) * 100}%` }}
                />
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-1 text-[10px] text-zinc-400">
        {all.map((d) => (
          <span key={d.day} className="flex-1 text-center">
            {d.day}
          </span>
        ))}
      </div>
    </div>
  );
}
