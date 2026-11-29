import { compactDaysAction } from './actions';

/**
 * The button that pulls claimed Days up into the free ones before them, so the
 * free Days end up at the end of the Calendar. Rendered only when there is
 * something to move. The last two Days stay put.
 */
export function CompactDays({
  calendarId,
  movableCount,
  from,
}: {
  calendarId: string;
  movableCount: number;
  from: 'list' | 'calendar';
}) {
  if (movableCount === 0) return null;
  return (
    <form action={compactDaysAction} className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <input type="hidden" name="id" value={calendarId} />
      <input type="hidden" name="from" value={from} />
      <button
        type="submit"
        className="rounded-full border border-zinc-900/15 bg-white px-3.5 py-1.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
      >
        Move free days to the end
      </button>
      <span className="text-xs text-zinc-500">
        Shifts {movableCount} claimed {movableCount === 1 ? 'day' : 'days'} earlier. The last two
        days stay put.
      </span>
    </form>
  );
}

/** What the last compaction did, read back from the redirect. */
export function CompactedNotice({ compacted }: { compacted?: string }) {
  if (compacted === undefined) return null;
  const moved = Number(compacted);
  return (
    <p role="status" className="rounded-md border border-border bg-white/90 px-3 py-2 text-sm">
      {Number.isInteger(moved)
        ? moved === 0
          ? 'Nothing to move — the free days are already at the end.'
          : `Moved ${moved} ${moved === 1 ? 'day' : 'days'} earlier. The free days are now at the end.`
        : 'Someone claimed a day while that was running, so nothing moved. Try again.'}
    </p>
  );
}
