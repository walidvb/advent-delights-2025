'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Header, type CalendarIdentityCopy } from './Header';
import { CalendarGrid } from './CalendarGrid';
import { DetailsCard } from './DetailsCard';
import { Player } from './Player';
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
  const {
    slug,
    currentDayIndex,
    variant,
    openedIndices,
    addOpenedIndex,
    mood,
    shuffleEnabled,
    setShuffleEnabled,
  } = useAdventDay();
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hoveredDay, setHoveredDay] = useState<Day | null>(null);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  // The Day shown large above the grid on a phone: today's, on arrival, or
  // Day 1 before anything has revealed.
  const [selectedIndex, setSelectedIndex] = useState(() =>
    Math.min(Math.max(currentDayIndex, 0), days.length - 1)
  );
  const [isInfoOpen, setIsInfoOpen] = useState(false);

  const openedSet = useMemo(() => new Set(openedIndices), [openedIndices]);

  // Sort opened indices to navigate through them in order
  const sortedOpenedIndices = useMemo(() => {
    return [...openedIndices].sort((a, b) => a - b);
  }, [openedIndices]);

  const handleReveal = useCallback(
    (index: number) => {
      addOpenedIndex(index);
    },
    [addOpenedIndex]
  );

  useEffect(() => {
    track(slug, 'view');
  }, [slug]);

  /** Starts Day `index` playing and counts the play, with how it started. */
  const startPlaying = useCallback(
    (index: number, how: PlayStart) => {
      setPlayingIndex(index);
      setIsPlaying(true);
      track(slug, 'play', { day: index + 1, variant, detail: how });
    },
    [slug, variant]
  );

  // Playing the Day already playing pauses or resumes it: not a new play.
  const handlePlay = useCallback(
    (index: number, how: Extract<PlayStart, 'click' | 'open'> = 'click') => {
      if (playingIndex === index) {
        setIsPlaying(!isPlaying);
      } else {
        startPlaying(index, how);
      }
    },
    [playingIndex, isPlaying, startPlaying]
  );

  const handlePlayPause = useCallback(() => {
    setIsPlaying(!isPlaying);
  }, [isPlaying]);

  const handleNext = useCallback(
    (how: Extract<PlayStart, 'auto' | 'skip'>) => {
      if (playingIndex === null || sortedOpenedIndices.length === 0) return;

      const others = sortedOpenedIndices.filter((i) => i !== playingIndex);
      const randomOther = () =>
        others.length > 0
          ? others[Math.floor(Math.random() * others.length)]
          : sortedOpenedIndices[0];
      const currentPos = sortedOpenedIndices.indexOf(playingIndex);

      let next: number;
      if (shuffleEnabled) {
        next = randomOther();
      } else if (currentPos === -1) {
        next = sortedOpenedIndices[0];
      } else if (currentPos === sortedOpenedIndices.length - 1) {
        // Past the last opened Day, the player carries on in shuffle.
        setShuffleEnabled(true);
        next = randomOther();
      } else {
        next = sortedOpenedIndices[currentPos + 1];
      }
      startPlaying(next, how);
    },
    [playingIndex, sortedOpenedIndices, shuffleEnabled, setShuffleEnabled, startPlaying]
  );

  const handlePrevious = useCallback(() => {
    if (playingIndex === null || sortedOpenedIndices.length === 0) return;

    const currentPos = sortedOpenedIndices.indexOf(playingIndex);
    const previous =
      currentPos === -1
        ? sortedOpenedIndices[sortedOpenedIndices.length - 1]
        : sortedOpenedIndices[
            (currentPos - 1 + sortedOpenedIndices.length) % sortedOpenedIndices.length
          ];
    startPlaying(previous, 'skip');
  }, [playingIndex, sortedOpenedIndices, startPlaying]);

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

  const currentDay =
    playingIndex !== null
      ? days.find((d) => d.dayIndex === playingIndex) || null
      : null;

  // Any link that leaves the site: a Contributor's page, a Track's buy link.
  // The Day is the one whose details are showing, if any.
  const handleLinkClick = (event: React.MouseEvent) => {
    const link = (event.target as Element).closest('a');
    if (!link || link.host === location.host) return;
    const day = hoveredDay ?? (isInfoOpen ? selectedDay : null);
    track(slug, 'outbound', { day: day ? day.dayIndex + 1 : undefined, detail: link.host });
  };

  return (
    <div className="relative min-h-screen pb-64 md:pb-24" onClickCapture={handleLinkClick}>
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
      <Player
        day={currentDay}
        isPlaying={isPlaying}
        onPlayPause={handlePlayPause}
        onNext={handleNext}
        onPrevious={handlePrevious}
      />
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
