'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { Header, type CalendarIdentityCopy } from './Header';
import { CalendarGrid } from './CalendarGrid';
import { DetailsCard } from './DetailsCard';
import { queueItem, usePlayer } from '../GlobalPlayer';
import { MobileHero } from './MobileHero';
import { Day, Contributor } from './types';
import { useAdventDay } from './AdventDayContext';
import type { Span } from './reveal';
import { instagramUrl } from '@/lib/instagram';
import { track, type PlayStart } from '@/lib/track';

interface AdventCalendarProps {
  span: Span;
  days: Day[];
  /** Null on a Self-filled Calendar, which credits nobody. */
  contributors: Contributor[] | null;
  /** The Calendar's name, description and logo, for the header. */
  identity: CalendarIdentityCopy;
}

export function AdventCalendar({ span, days, contributors, identity }: AdventCalendarProps) {
  const { slug, currentDayIndex, variant, openedIndices, addOpenedIndex, mood } = useAdventDay();
  const player = usePlayer();
  // What the shared player has on, if it is one of this Calendar's Days in the Variant shown.
  const playingIndex =
    player.current?.calendar.slug === slug && player.current.calendar.variant === variant
      ? player.current.calendar.day - 1
      : null;
  const isPlaying = player.playing;
  const [hoveredDay, setHoveredDay] = useState<Day | null>(null);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  // The Day shown large above the grid on a phone: today's, on arrival, or
  // Day 1 before anything has revealed.
  const [selectedIndex, setSelectedIndex] = useState(() =>
    Math.min(Math.max(currentDayIndex, 0), days.length - 1)
  );
  const [isInfoOpen, setIsInfoOpen] = useState(false);

  const openedSet = useMemo(() => new Set(openedIndices), [openedIndices]);

  useEffect(() => {
    track(slug, 'view');
  }, [slug]);

  const handleReveal = useCallback(
    (index: number) => {
      addOpenedIndex(index);
    },
    [addOpenedIndex]
  );

  // Starts the Day at `index` with the opened Days, in order, queued behind it.
  // Playing the Day already on pauses or resumes it: not a new play.
  const handlePlay = useCallback(
    (index: number, how: Extract<PlayStart, 'click' | 'open'> = 'click') => {
      if (playingIndex === index) return player.toggle();
      const indices = [...new Set([...openedIndices, index])].sort((a, b) => a - b);
      const queue = indices.flatMap((i) => {
        const day = days.find((d) => d.dayIndex === i);
        const item = day && queueItem({ slug, name: identity.name }, day, variant);
        return item ? [item] : [];
      });
      const at = queue.findIndex((item) => item.calendar.day - 1 === index);
      if (at >= 0) player.play(queue, at, how);
    },
    [playingIndex, player, openedIndices, days, slug, identity.name, variant]
  );

  const handleHover = useCallback(
    (day: Day | null, event: React.MouseEvent | null) => {
      setHoveredDay(day);
      if (event) {
        setMousePosition({ x: event.clientX, y: event.clientY });
      }
    },
    []
  );

  const handleMobileSelect = useCallback((day: Day) => {
    setSelectedIndex(day.dayIndex);
  }, []);

  // A swipe on the hero steps to the neighbouring Day, as far as today.
  const handleStep = useCallback(
    (direction: -1 | 1) => {
      setSelectedIndex((index) =>
        Math.min(Math.max(index + direction, 0), Math.max(currentDayIndex, 0))
      );
    },
    [currentDayIndex]
  );

  const selectedDay = days.find((d) => d.dayIndex === selectedIndex) ?? null;

  // Opening a door plays what is behind it, if anything is.
  const handleHeroOpen = useCallback(() => {
    handleReveal(selectedIndex);
    if (selectedDay?.tracks[variant]) handlePlay(selectedIndex, 'open');
  }, [selectedIndex, selectedDay, variant, handleReveal, handlePlay]);

  const handleDetailsPlay = useCallback(() => {
    if (hoveredDay) {
      handlePlay(hoveredDay.dayIndex);
    }
  }, [hoveredDay, handlePlay]);

  // Any link that leaves the site: a Contributor's page, a Track's buy link.
  // The Day is the one whose details are showing, if any.
  const handleLinkClick = (event: React.MouseEvent) => {
    const link = (event.target as Element).closest('a');
    if (!link || link.host === location.host) return;
    const day = hoveredDay ?? (isInfoOpen ? selectedDay : null);
    track(slug, 'outbound', { day: day ? day.dayIndex + 1 : undefined, detail: link.host });
  };

  return (
    <div className="relative flex min-h-screen flex-col" onClickCapture={handleLinkClick}>
      <AnimatePresence>
        <motion.div
          key={mood}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: `url(${
              mood === 'light' ? '/light.webp' : '/dark.webp'
            })`,
          }}
        />
      </AnimatePresence>
      <Header identity={identity} />
      {selectedDay && (
        <MobileHero
          day={selectedDay}
          isRevealed={openedSet.has(selectedDay.dayIndex)}
          isPlaying={isPlaying && playingIndex === selectedDay.dayIndex}
          onOpen={handleHeroOpen}
          onPlay={() => handlePlay(selectedDay.dayIndex)}
          onInfo={() => setIsInfoOpen(true)}
          onStep={handleStep}
        />
      )}
      <CalendarGrid
        span={span}
        days={days}
        revealedIndices={openedSet}
        playingIndex={playingIndex}
        isPlaying={isPlaying}
        selectedIndex={selectedIndex}
        onReveal={handleReveal}
        onPlay={handlePlay}
        onHover={handleHover}
        onMobileSelect={handleMobileSelect}
      />
      {contributors && contributors.length > 0 && (
        <Participants contributors={contributors} mood={mood} />
      )}
      <DetailsCard
        day={hoveredDay}
        position={mousePosition}
        isPlaying={isPlaying && hoveredDay?.dayIndex === playingIndex}
        onPlay={handleDetailsPlay}
        mobileDay={isInfoOpen ? selectedDay : null}
        onCloseMobile={() => setIsInfoOpen(false)}
      />
      <footer
        className={`mt-auto flex items-center justify-between border-t px-6 py-3.5 backdrop-blur-[6px] lg:px-10 ${
          mood === 'light' ? 'border-zinc-200 bg-white/95 text-zinc-500' : 'border-white/10 bg-zinc-900/75 text-zinc-400'
        }`}
      >
        <span className="text-[13px]">
          Want your own?{' '}
          <Link href="/dashboard/new" className="text-teal-600 hover:text-teal-700">
            this way
          </Link>
        </span>
        <span className="hidden text-xs sm:block">
          Made in 2025, with <span className="text-red-500">🩶</span> by Aline &amp; Walid
        </span>
      </footer>
    </div>
  );
}

/**
 * Who is in this Calendar, under the grid. Names only, in the payload's
 * most-recent-first order — which Day belongs to whom stays behind the doors.
 */
function Participants({ contributors, mood }: { contributors: Contributor[]; mood: string }) {
  const light = mood === 'light';
  return (
    <section className="mx-auto max-w-3xl px-6 pt-6 text-center">
      <h2
        className={`mb-2 font-mono text-[11px] uppercase tracking-wide ${
          light ? 'text-zinc-500' : 'text-zinc-400'
        }`}
      >
        With music from
      </h2>
      <p className={`text-sm leading-relaxed ${light ? 'text-zinc-700' : 'text-zinc-200'}`}>
        {contributors.map((contributor, index) => (
          <span key={contributor.name}>
            {index > 0 && ' · '}
            {contributor.link || contributor.instagram ? (
              <a
                href={contributor.link || instagramUrl(contributor.instagram)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                {contributor.name}
              </a>
            ) : (
              contributor.name
            )}
          </span>
        ))}
      </p>
    </section>
  );
}
