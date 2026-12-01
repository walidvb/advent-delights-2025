'use client';

import { useOptimistic, useTransition, type ReactNode } from 'react';
import { setSelfFilledAction } from './actions';

const FILLERS = [
  { selfFilled: true, label: 'Me' },
  { selfFilled: false, label: 'Friends' },
] as const;

/**
 * Who fills the Calendar: the Curator (Self-filled) or Contributors through the
 * Submit slug. Two buttons, the current one pressed, the same shape as the
 * Start switch beside it.
 *
 * `friends` is what only matters when Contributors fill it — the Submit link,
 * who has joined. It slides in and out with the switch, which flips at once
 * and is confirmed by the server behind it.
 */
export function SelfFilledToggle({
  calendarId,
  selfFilled,
  friends,
}: {
  calendarId: string;
  selfFilled: boolean;
  friends: ReactNode;
}) {
  const [shown, setShown] = useOptimistic(selfFilled);
  const [, startTransition] = useTransition();

  const choose = (next: boolean) =>
    startTransition(async () => {
      setShown(next);
      await setSelfFilledAction(calendarId, next);
    });

  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-mono text-[11px] uppercase tracking-wide text-zinc-400">Who fills the calendar?</span>
      <div
        role="radiogroup"
        aria-label="Who fills the calendar?"
        className="inline-flex self-start rounded-full border border-zinc-900/10 bg-zinc-100 p-0.5 text-sm"
      >
        {FILLERS.map((filler) => {
          const current = filler.selfFilled === shown;
          return (
            <button
              key={filler.label}
              type="button"
              role="radio"
              aria-checked={current}
              disabled={current}
              onClick={() => choose(filler.selfFilled)}
              className={`rounded-full px-3 py-1 transition-colors ${
                current ? 'bg-white font-medium text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {filler.label}
            </button>
          );
        })}
      </div>
      <span className="text-xs text-zinc-500">
        {shown
          ? 'Click a day in the grid to fill it in. You see everything behind each door — the surprise is off for you.'
          : 'Friends claim a day through the Submit link. You see who joined, never what they picked.'}
      </span>

      {/* Rows animate from 0fr to 1fr: a height transition to the content's own size. */}
      <div
        aria-hidden={shown}
        inert={shown}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
          shown ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'
        }`}
      >
        <div className="overflow-hidden">
          <div className="flex flex-col gap-4 pt-3">{friends}</div>
        </div>
      </div>
    </div>
  );
}
