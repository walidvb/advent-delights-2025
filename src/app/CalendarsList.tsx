'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { dayDateLabel, isArchived, revealedDayCount, type Span } from '@/app/advent/reveal';
import { MaskedCover } from '@/app/advent/MaskedCover';
import type { Day, TrackVariant } from '@/app/advent/types';
import { queueItem, usePlayer, type QueueItem } from './GlobalPlayer';
import { track as trackEvent, type PlayStart } from '@/lib/track';
import { VariantPill } from './PeekGrid';
import { cn } from '@/lib/utils';

export type ListedCalendar = {
  slug: string;
  name: string;
  year: number;
  span: Span;
  variants: TrackVariant[];
  /** Only the Days that hold a Track: an empty Day is simply absent. */
  days: Day[];
};

const HALO_COVERS = 16;
const noSubscription = () => () => {};

// Which doors are opened lives in localStorage, read as an external store so the
// server's sealed doors and the first client render agree.
const OPENED_CHANGED = 'advent-opened-changed';
const subscribeOpened = (onChange: () => void) => {
  window.addEventListener('storage', onChange);
  window.addEventListener(OPENED_CHANGED, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(OPENED_CHANGED, onChange);
  };
};
const startOfToday = () => new Date().setHours(0, 0, 0, 0);

// The door slides out the way the viewer is heading and the next one in from
// that side.
const slide = {
  enter: (dir: number) => ({ x: dir > 0 ? '150%' : '-150%' }),
  center: { x: 0 },
  exit: (dir: number) => ({ x: dir > 0 ? '-150%' : '150%' }),
};

export function CalendarsList({ calendars, serverToday }: { calendars: ListedCalendar[]; serverToday: number }) {
  // The viewer's own date decides what has revealed; the server's stands in
  // until hydration so the two renders agree.
  const today = useSyncExternalStore(noSubscription, startOfToday, () => serverToday);
  const [variant, setVariant] = useState<'light' | 'heavy'>('light');

  const rows = calendars.map((calendar) => ({
    calendar,
    revealed: revealedDayCount(calendar.span, new Date(today)),
    archived: isArchived(calendar.span, new Date(today)),
  }));
  const live = rows.filter((r) => !r.archived);
  const archive = rows.filter((r) => r.archived);

  const headDay = Math.max(0, ...live.map((r) => r.revealed));
  const headline =
    live.length === 0
      ? 'Calendars'
      : headDay === 0
        ? `Opens ${dayDateLabel(live[0].calendar.span, 1)}`
        : `Day ${headDay}`;

  return (
    <section id="calendars" className="scroll-mt-4 bg-[#f5f3ee] px-5 py-12 text-zinc-900 lg:px-10">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-title text-[44px] leading-none font-light italic lg:text-[56px]">
          {headline}
        </h2>
        <VariantPill variant={variant} onChange={setVariant} />
      </div>

      {live.length > 0 && (
        <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {live.map(({ calendar, revealed }) => (
            <CalendarDoor key={calendar.slug} calendar={calendar} revealed={revealed} variant={variant} />
          ))}
        </div>
      )}

      {archive.length > 0 && (
        <section className="mt-10 flex flex-col gap-2.5 border-t border-zinc-300 pt-4">
          <h2 className="text-base font-medium">Archive</h2>
          {archive.map(({ calendar: c }) => (
            <Link
              key={c.slug}
              href={`/calendar/${c.slug}`}
              className="relative block overflow-hidden rounded-[10px]"
            >
              <div aria-hidden="true" className="absolute inset-0 flex gap-[3px]">
                {c.days.flatMap((d) => d.tracks[c.variants[0]]?.coverImage ?? []).map((cover, i) => (
                  <div
                    key={i}
                    className="flex-1 bg-zinc-300 bg-cover bg-center opacity-50 blur-[5px] transition-[filter,opacity] duration-200 hover:opacity-100 hover:blur-none"
                    style={{ backgroundImage: `url(${cover})` }}
                  />
                ))}
              </div>
              <div className="pointer-events-none relative flex gap-6 px-4 py-3.5 text-[15px]">
                <span className="w-20 text-zinc-700">{c.year}</span>
                <span className="font-medium">{c.name}</span>
              </div>
            </Link>
          ))}
        </section>
      )}
    </section>
  );
}

/**
 * One live Calendar's door: today's Day, sealed until the viewer opens it, with
 * arrows to the neighbouring Days that hold a Track. Which doors a viewer has
 * opened is kept on their device under the same key the Calendar's own page
 * uses, so opening one here opens it there.
 */
function CalendarDoor({
  calendar,
  revealed,
  variant,
}: {
  calendar: ListedCalendar;
  revealed: number;
  variant: TrackVariant;
}) {
  const player = usePlayer();
  const [picked, setPicked] = useState<{ n: number; dir: number } | null>(null);
  // The Day whose door is opening: its window grows for a moment before it counts as opened.
  const [revealing, setRevealing] = useState<number | null>(null);
  const storageKey = `advent-opened:${calendar.slug}`;
  const stored = useSyncExternalStore(
    subscribeOpened,
    () => localStorage.getItem(storageKey) ?? '',
    () => '',
  );
  const openedMap: Record<string, number[]> = stored ? JSON.parse(stored) : {};
  const setOpenedMap = (map: Record<string, number[]>) => {
    localStorage.setItem(storageKey, JSON.stringify(map));
    window.dispatchEvent(new Event(OPENED_CHANGED));
  };

  const shownVariant = calendar.variants.includes(variant) ? variant : calendar.variants[0];
  const opened = openedMap[shownVariant] ?? [];
  const shown = calendar.days.filter((d) => d.dayIndex < revealed);
  const selected = Math.min(picked?.n ?? revealed, revealed);
  const dir = picked?.dir ?? 1;
  const day = shown.find((d) => d.dayIndex + 1 === selected);
  const track = day?.tracks[shownVariant];
  const prev = shown.findLast((d) => d.dayIndex + 1 < selected);
  const next = shown.find((d) => d.dayIndex + 1 > selected);
  // Day numbers are 1-based, the stored indices 0-based.
  const isOpen = opened.includes(selected - 1);
  const maskState = revealing === selected ? 'revealing' : isOpen ? 'revealed' : 'initial';

  // The halo is every revealed Day's cover, repeated to fill the grid. It does
  // not change as the door is paged.
  const covers = shown.flatMap((d) => d.tracks[shownVariant]?.coverImage ?? []);
  const halo = covers.length
    ? Array.from({ length: HALO_COVERS }, (_, i) => covers[i % covers.length])
    : [];

  // The opened Days' Tracks, plus `extra` for a door being opened right now.
  const queueWith = (extra: number[]): QueueItem[] =>
    shown.flatMap((d) => {
      const item = [...opened, ...extra].includes(d.dayIndex)
        ? queueItem({ slug: calendar.slug, name: calendar.name }, d, shownVariant)
        : null;
      return item ? [item] : [];
    });
  const startPlaying = (queue: QueueItem[], how: Extract<PlayStart, 'click' | 'open'>) =>
    track && player.play(queue, queue.findIndex((q) => q.calendar.day === selected), how);

  const onTrack =
    player.current?.calendar.slug === calendar.slug &&
    player.current.calendar.day === selected &&
    player.current.calendar.variant === shownVariant;
  const isPlaying = onTrack && player.playing;
  const onPlay = () => {
    if (!track) return;
    if (onTrack) player.toggle();
    else startPlaying(queueWith([]), 'click');
  };
  // Opening a door grows its window, then marks it opened and starts the Track.
  const onOpen = () => {
    const index = selected - 1;
    setRevealing(selected);
    setTimeout(() => {
      setOpenedMap({ ...openedMap, [shownVariant]: [...opened, index] });
      setRevealing(null);
      // Counted as the Calendar's own page counts it: `late` when its date has passed.
      trackEvent(calendar.slug, 'open', {
        day: selected,
        variant: shownVariant,
        detail: selected < revealed ? 'late' : '',
      });
      startPlaying(queueWith([index]), 'open');
    }, 600);
  };

  const go = (target: Day | undefined, dir: number) =>
    target && setPicked({ n: target.dayIndex + 1, dir });

  return (
    <div className="flex flex-col gap-2.5">
      <div className="relative aspect-square overflow-hidden rounded-2xl">
        <div aria-hidden="true" className="absolute -inset-3 grid grid-cols-4 gap-1 opacity-55 blur-[7px]">
          {halo.map((cover, i) => (
            <div
              key={i}
              className="aspect-square bg-zinc-300 bg-cover bg-center"
              style={{ backgroundImage: `url(${cover})` }}
            />
          ))}
        </div>

        <AnimatePresence initial={false} custom={dir}>
          <motion.div
            key={selected}
            custom={dir}
            variants={slide}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'absolute inset-[15%] flex items-center justify-center overflow-hidden rounded-lg bg-zinc-100 text-center text-sm',
              !track && 'border border-dashed border-zinc-500',
            )}
          >
            {track ? (
              <>
                {!isOpen && (
                  <div
                    className="absolute inset-0 bg-cover bg-center"
                    style={{
                      backgroundImage: `url(${track.coverImage})`,
                      filter: 'blur(40px)',
                      transform: 'scale(1.1)',
                    }}
                  />
                )}
                <MaskedCover
                  dayIndex={selected - 1}
                  variant={shownVariant}
                  coverImage={track.coverImage}
                  fallbackColor="#d4d4d8"
                  state={maskState}
                />
                <button
                  type="button"
                  onClick={isOpen ? onPlay : revealing === null ? onOpen : undefined}
                  aria-label={
                    isOpen ? `${isPlaying ? 'Pause' : 'Play'} ${track.trackName}` : `Open day ${selected}`
                  }
                  className="group relative flex size-full cursor-pointer items-center justify-center border-0 bg-transparent text-white"
                >
                  {isOpen && (
                    <span
                      className={cn(
                        'flex size-14 items-center justify-center rounded-full bg-black/45 transition-opacity',
                        onTrack ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
                      )}
                    >
                      {isPlaying ? <Pause /> : <Play />}
                    </span>
                  )}
                </button>
              </>
            ) : revealed === 0 ? (
              <span>Opens {dayDateLabel(calendar.span, 1)}</span>
            ) : (
              <span>Empty door</span>
            )}
          </motion.div>
        </AnimatePresence>

        {(
          [
            [prev, -1, 'Previous track', ChevronLeft, 'left-2'],
            [next, 1, 'Next track', ChevronRight, 'right-2'],
          ] as const
        ).map(([target, direction, label, Icon, side]) => (
          <button
            key={label}
            type="button"
            disabled={!target}
            onClick={() => go(target, direction)}
            aria-label={`${label} in ${calendar.name}`}
            className={cn(
              'absolute top-1/2 z-10 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-zinc-500 bg-[#f5f3ee]/90 disabled:cursor-default disabled:opacity-30',
              side,
            )}
          >
            <Icon />
          </button>
        ))}
      </div>

      <Link href={`/calendar/${calendar.slug}`} className="font-medium">
        {calendar.name}
      </Link>
      <span className="text-sm text-zinc-700">
        {track
          ? isOpen
            ? `Day ${selected} · ${[track.artistName, track.trackName].filter(Boolean).join(' – ')}${day?.creditedTo ? ` · by ${day.creditedTo}` : ''}`
            : `Day ${selected} · open the door`
          : revealed === 0
            ? 'Not open yet'
            : 'Nobody claimed this day'}
      </span>
    </div>
  );
}
