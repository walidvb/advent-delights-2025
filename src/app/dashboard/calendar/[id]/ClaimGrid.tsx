'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useOptimistic, useState, useTransition } from 'react';
import type { CuratedDay, MoveResult } from '@/lib/curation';
import { dayDate, dayDateLabel, gridOffset, moveWithShift, type DayMove, type Span } from '@/app/advent/reveal';
import { moveSubmissionAction } from '@/app/dashboard/actions';

/**
 * The Curator's grid of Days. Claim state and credited names only — nothing
 * about what was submitted, by construction of the data this receives.
 *
 * **Names are hidden by default**, behind a switch the Curator flips
 * themselves. A Curator only needs a name to chase the people who haven't
 * submitted, so showing them is the occasional case, not the resting one —
 * and the switch is purely a display choice: the names are already in this
 * component's props either way, never fetched on demand.
 *
 * **A self-filled Calendar's grid is the way in to filling it**: every Day that
 * can still take a Submission links to its form, empty or not, and there are no
 * names to hide — they are all the Curator's own.
 *
 * **A claimed Day can be dragged onto another** that has not revealed yet.
 * Whoever already held the target is shifted to the closest Day still
 * available; the grid shows the result at once and the server confirms it.
 */
export function ClaimGrid({
  calendarId,
  span,
  days,
  selfFilled,
}: {
  calendarId: string;
  span: Span;
  days: CuratedDay[];
  selfFilled: boolean;
}) {
  const [showNames, setShowNames] = useState(false);
  const offset = gridOffset(span);
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [shownDays, moveOptimistically] = useOptimistic(days, applyMove);
  const [dragged, setDragged] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  function drop(to: number) {
    const from = dragged;
    setDragged(null);
    setOver(null);
    if (from === null || from === to) return;
    setProblem(null);
    startTransition(async () => {
      moveOptimistically({ from, to });
      const result = await moveSubmissionAction(calendarId, from, to);
      if (result !== 'moved') setProblem(MOVE_PROBLEMS[result]);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {!selfFilled && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowNames((v) => !v)}
            className={`flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
              showNames
                ? 'border-transparent bg-zinc-900 text-zinc-50'
                : 'border-white/70 bg-white/80 text-zinc-700'
            }`}
          >
            Show names
            <span
              className={`flex h-[22px] w-[38px] items-center rounded-full p-[3px] transition-colors ${
                showNames ? 'justify-end bg-white/35' : 'justify-start bg-zinc-300'
              }`}
            >
              <span className="size-4 rounded-full bg-white shadow" />
            </span>
          </button>
        </div>
      )}

      {problem && (
        <p role="status" className="rounded-md border border-border bg-white/90 px-3 py-2 text-sm">
          {problem}
        </p>
      )}

      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {offset > 0 && <div aria-hidden style={{ gridColumn: `span ${offset}` }} />}
        {shownDays.map((day) => {
          const claimed = Boolean(day.claimedBy);
          const label = selfFilled
            ? claimed
              ? 'filled'
              : day.claimable
                ? '+ fill'
                : day.movable
                  ? 'today'
                  : 'empty'
            : claimed
              ? showNames
                ? day.claimedBy
                : 'claimed'
              : day.claimable
                ? 'free'
                : day.movable
                  ? 'today'
                  : 'unclaimed';
          const linked = claimed || (selfFilled && day.claimable);
          const draggable = claimed && day.movable;
          const dropTarget = dragged !== null && day.movable && dragged !== day.day;
          const tone = claimed
            ? 'border border-white/70 bg-white/90 shadow-[0_1px_2px_rgba(0,0,0,.04)]'
            : day.movable
              ? 'border border-dashed border-zinc-900/25 bg-white/45'
              : 'border border-zinc-900/10 bg-zinc-900/25 text-white/70';

          const cell = (
            <div
              title={dayDateLabel(span, day.day)}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-lg px-0 pt-2.5 text-center sm:p-1 ${tone} ${
                over === day.day ? 'ring-2 ring-zinc-900' : ''
              } ${dragged === day.day ? 'opacity-40' : ''}`}
            >
              {/* The date, not the position: the last door reads 24 whatever the start. */}
              <span className="absolute left-1.5 top-1 font-mono text-[10px] text-zinc-400">
                {dayDate(span, day.day).getDate()}
              </span>
              <span className="line-clamp-2 text-[9px] font-medium leading-tight [overflow-wrap:anywhere] sm:px-1 sm:text-[11px]">
                {label}
              </span>
            </div>
          );

          return (
            <div
              key={day.day}
              onDragOver={(event) => {
                if (!dropTarget) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
                if (over !== day.day) setOver(day.day);
              }}
              onDragLeave={() => over === day.day && setOver(null)}
              onDrop={(event) => {
                event.preventDefault();
                if (dropTarget) drop(day.day);
              }}
            >
              {linked ? (
                <Link
                  className={`block transition-transform hover:-translate-y-0.5 ${draggable ? 'cursor-grab active:cursor-grabbing' : ''}`}
                  href={`/dashboard/calendar/${calendarId}/day/${day.day}`}
                  draggable={draggable}
                  onDragStart={(event) => {
                    if (!draggable) return event.preventDefault();
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', String(day.day));
                    setDragged(day.day);
                  }}
                  onDragEnd={() => {
                    setDragged(null);
                    setOver(null);
                  }}
                >
                  {cell}
                </Link>
              ) : (
                cell
              )}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm border border-zinc-900/15 bg-white" />{' '}
          {selfFilled ? 'filled' : 'claimed'}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm border border-dashed border-zinc-900/30" />{' '}
          {selfFilled ? 'empty — click to fill' : 'free'}
        </span>
        <span>Drag a {selfFilled ? 'filled' : 'claimed'} day onto another to move it.</span>
      </div>
    </div>
  );
}

const MOVE_PROBLEMS: Record<Exclude<MoveResult, 'moved'>, string> = {
  'not-found': 'This Calendar is not one you curate.',
  'not-allowed': 'That day opened before today, so it stays as it is.',
  conflict: 'Someone claimed a day while that was moving, so nothing moved. Try again.',
};

/** The grid as it will be once the server has made the same move. */
function applyMove(days: CuratedDay[], { from, to }: DayMove): CuratedDay[] {
  const moves = moveWithShift(
    days.filter((day) => day.claimedBy).map((day) => day.day),
    days.filter((day) => day.movable).map((day) => day.day),
    from,
    to,
  );
  if (!moves?.length) return days;
  const names = new Map(days.map((day) => [day.day, day.claimedBy]));
  const next = new Map(names);
  for (const move of moves) next.set(move.from, null);
  for (const move of moves) next.set(move.to, names.get(move.from) ?? null);
  return days.map((day) => ({ ...day, claimedBy: next.get(day.day) ?? null }));
}
