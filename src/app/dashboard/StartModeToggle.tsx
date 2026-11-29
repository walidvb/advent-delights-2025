import { dayDateLabel, hasChoosableStart, START_MODES, type Span, type StartMode } from '@/app/advent/reveal';
import { setStartModeAction } from './actions';

/**
 * Where a Calendar's Days start: Advent Sunday or the 1st of December. Both
 * end on the 24th. Two buttons, the current one pressed; the other changes the
 * start, keeping every Submission on its date. Shared by the Curator's settings
 * and the Admin list, and sends each back where it came from.
 *
 * Nothing for a Calendar from before 2026, which has no choice of start.
 */
export function StartModeToggle({
  calendarId,
  span,
  from,
}: {
  calendarId: string;
  span: Span;
  from: 'admin' | 'calendar';
}) {
  if (!hasChoosableStart(span)) return null;
  const modes = Object.keys(START_MODES) as StartMode[];
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-mono text-[11px] uppercase tracking-wide text-zinc-400">Starts on</span>
      <div role="radiogroup" aria-label="Starts on" className="inline-flex self-start rounded-full border border-zinc-900/10 bg-zinc-100 p-0.5 text-sm">
        {modes.map((mode) => {
          const current = mode === span.start_mode;
          return (
            <form key={mode} action={setStartModeAction.bind(null, calendarId, mode, from)}>
              <button
                type="submit"
                role="radio"
                aria-checked={current}
                disabled={current}
                className={`rounded-full px-3 py-1 transition-colors ${
                  current ? 'bg-white font-medium text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {START_MODES[mode]}
              </button>
            </form>
          );
        })}
      </div>
      <span className="text-xs text-zinc-500">
        {dayDateLabel(span, 1)} to December 24. Switching keeps everyone on their date.
      </span>
    </div>
  );
}

/** What the last start change did, read back from the redirect. */
export function StartChangedNotice({ start }: { start?: string }) {
  if (start === undefined || start === 'changed') return null;
  return (
    <p role="status" className="rounded-md border border-border bg-white/90 px-3 py-2 text-sm">
      {start === 'revealed'
        ? 'A claimed day has already opened, so the start stays as it is.'
        : start === 'conflict'
          ? 'Someone claimed a day while that was running, so nothing changed. Try again.'
          : 'That calendar’s start can’t be changed.'}
    </p>
  );
}
