import Link from 'next/link';
import { calendarPath } from '@/lib/calendars';
import type { SiteAnalytics as Stats } from '@/lib/analytics';
import {
  Columns,
  Rows,
  SOURCE_NAMES,
  card,
  heading,
  shortDate,
} from '@/app/dashboard/calendar/[id]/Analytics';

/**
 * The whole site at a glance, for Admins: how people reach the home page, and
 * which Calendars they spend time in. Each Calendar's own detail is on its
 * dashboard.
 */
export function SiteAnalytics({ stats }: { stats: Stats }) {
  const tiles: [string, number][] = [
    ['Home page visitors', stats.homeVisitors],
    ['Home page views', stats.homeViews],
    ['Calendar visitors', stats.calendarVisitors],
    ['Doors opened', stats.opens],
    ['Plays', stats.plays],
  ];

  return (
    <section className="flex flex-col gap-4">
      <div className={card}>
        <span className={heading}>Site analytics</span>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {tiles.map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5">
              <dt className="text-xs text-zinc-500">{label}</dt>
              <dd className="text-2xl font-light tabular-nums text-zinc-900">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-zinc-500">
          No cookies, nothing personal kept. Visitors are counted once per date, and once per Calendar for
          Calendar visitors. Nothing an Admin does while signed in is counted.
        </p>
      </div>

      <div className={card}>
        <span className={heading}>Home page visitors per date</span>
        {stats.homeByDate.length ? (
          <Columns bars={stats.homeByDate.map((b) => ({ ...b, label: shortDate(b.label) }))} unit="visitors" />
        ) : (
          <p className="text-sm text-zinc-500">Nothing yet.</p>
        )}
      </div>

      <div className={card}>
        <span className={heading}>Where home page visitors came from</span>
        <Rows bars={stats.homeSources.map((b) => ({ ...b, label: SOURCE_NAMES[b.label] ?? b.label }))} />
      </div>

      <div className={card}>
        <span className={heading}>Calendars by visitors</span>
        {stats.calendars.length === 0 ? (
          <p className="text-sm text-zinc-500">Nothing yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-zinc-500">
              <tr>
                <th className="py-1 font-normal">Calendar</th>
                <th className="py-1 text-right font-normal">Visitors</th>
                <th className="py-1 text-right font-normal">Doors opened</th>
                <th className="py-1 text-right font-normal">Plays</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {stats.calendars.map((c) => (
                <tr key={c.slug} className="border-t border-zinc-100">
                  <td className="py-1.5">
                    <Link href={calendarPath(c.slug)} className="hover:underline">
                      {c.name}
                    </Link>{' '}
                    <span className="text-zinc-400">{c.year}</span>
                  </td>
                  <td className="py-1.5 text-right">{c.visitors}</td>
                  <td className="py-1.5 text-right">{c.opens}</td>
                  <td className="py-1.5 text-right">{c.plays}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
