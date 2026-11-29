'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { Day, Track } from './types';
import { useAdventDay } from './AdventDayContext';
import { dayDateLabel } from './reveal';
import { instagramUrl } from '@/lib/instagram';

interface DetailsCardProps {
  day: Day | null;
  position: { x: number; y: number };
  isPlaying: boolean;
  onPlay: () => void;
  /** The hero's Day whose note is open in the sheet, on a phone. */
  mobileDay: Day | null;
  onCloseMobile: () => void;
}

export function DetailsCard({
  day,
  position,
  isPlaying,
  onPlay,
  mobileDay,
  onCloseMobile,
}: DetailsCardProps) {
  const { variant } = useAdventDay();

  const cardRef = useRef<HTMLDivElement>(null);
  const [cardPosition, setCardPosition] = useState({ left: 0, top: 0 });

  useLayoutEffect(() => {
    if (!day || typeof window === 'undefined') return;

    const padding = 16;
    const cardWidth = cardRef.current?.offsetWidth ?? 320;
    const cardHeight = cardRef.current?.offsetHeight ?? 500;

    let left = position.x + 20;
    let top = position.y - 100;

    if (left + cardWidth > window.innerWidth - padding) {
      left = position.x - cardWidth - 20;
    }
    if (left < padding) {
      left = padding;
    }

    if (top + cardHeight > window.innerHeight - padding) {
      top = window.innerHeight - cardHeight - padding;
    }
    if (top < padding) {
      top = padding;
    }

    setCardPosition({ left, top });
  }, [position.x, position.y, day]);

  return (
    <>
      {/* Desktop hover card */}
      <AnimatePresence>
        {day && (
          <motion.div
            ref={cardRef}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-none fixed z-100 w-80 max-h-[calc(100vh-32px)] overflow-y-auto rounded-[12px] p-[20px] backdrop-blur-[25px] backdrop-filter bg-[rgba(251,251,251,0.7)] shadow-[-1px_-1px_8px_0px_rgba(255,255,255,0.7),1px_1px_8px_0px_rgba(54,60,83,0.25)] hidden md:block"
            style={cardPosition}
          >
            <CardContent
              track={day.tracks[variant]}
              creditedTo={day.creditedTo}
              dayIndex={day.dayIndex}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile sheet: the note behind the hero's i */}
      <AnimatePresence>
        {mobileDay && (
          <>
            <motion.div
              key="scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 z-30 bg-black/30 md:hidden"
            />
            <motion.div
              key="sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="fixed inset-x-0 bottom-0 z-30 max-h-[75vh] overflow-y-auto rounded-t-2xl bg-[rgba(251,251,251,0.97)] px-6 pb-10 pt-6 text-black backdrop-blur-[25px] md:hidden"
            >
              <button
                onClick={onCloseMobile}
                aria-label="Close"
                className="absolute right-4 top-3 rounded-full bg-black/10 p-1.5"
              >
                <X className="h-5 w-5" />
              </button>
              <SheetContent day={mobileDay} track={mobileDay.tracks[variant]} />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

function SheetContent({ day, track }: { day: Day; track: Track | undefined }) {
  if (!track) return null;
  const contributorHref =
    day.contributorLink ||
    (day.contributorInstagram ? instagramUrl(day.contributorInstagram) : '');
  return (
    <>
      <h3 className="pr-8 text-2xl font-bold leading-tight tracking-tight">
        {track.trackName}
      </h3>
      <p className="mb-4 font-medium">by {track.artistName}</p>
      {track.description && (
        <p className="mb-6 whitespace-pre-line leading-relaxed">{track.description}</p>
      )}
      <div className="flex flex-wrap items-center gap-3 text-sm font-medium">
        {track.buyLink && (
          <a
            href={track.buyLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-full border border-black/15 px-4 py-2 text-teal-700"
          >
            <img
              src="/bandcamp-button-circle-line-green/bandcamp-button-circle-line-green-128.png"
              alt=""
              className="h-4 w-4"
            />
            Buy track
          </a>
        )}
        {/* Empty on a Self-filled Calendar, which credits nobody. */}
        {day.creditedTo &&
          (contributorHref ? (
            <a
              href={contributorHref}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-black/15 px-4 py-2"
            >
              from {day.creditedTo}
              {day.contributorInstagram && !day.contributorLink && (
                <span className="text-zinc-500"> @{day.contributorInstagram}</span>
              )}
            </a>
          ) : (
            <span className="px-1 py-2">from {day.creditedTo}</span>
          ))}
      </div>
    </>
  );
}

function CardContent({
  track,
  creditedTo,
  dayIndex,
}: {
  track: Track | undefined;
  creditedTo: string;
  dayIndex: number;
}) {
  const { span } = useAdventDay();
  const { coverImage, description, artistName, trackName } = track ?? {};

  return (
    <>
      <div className="relative mb-2 aspect-square w-full overflow-hidden rounded-[4px]">
        <img
          src={coverImage}
          alt={`Day ${dayIndex + 1}`}
          className="absolute inset-0 w-full h-full object-cover"
        />
      </div>

      <div className="py-2 flex w-full items-center justify-start gap-1 text-[16px] font-bold tracking-[-0.64px] text-black">
        <p>{dayDateLabel(span, dayIndex + 1)}</p>
      </div>

      <div className="py-2 flex items-start gap-3">
        <div className="flex min-w-0 flex-col">
          <h3 className="text-[32px] font-bold leading-[32px] tracking-[-1.28px] text-black line-clamp-2">
            {trackName || 'Track Title'}
          </h3>
          <p className="text-[16px] font-medium tracking-[-0.64px] text-black truncate">
            by {artistName}
          </p>
        </div>
      </div>

      <p className="py-2 text-[16px] leading-normal tracking-[-0.64px] text-black">
        {description}
      </p>

      {/* Empty on a Self-filled Calendar, which credits nobody. */}
      {creditedTo && (
        <p className="text-[16px] font-bold text-right tracking-[-0.64px] text-black">
          Submitted by: {creditedTo}
        </p>
      )}
    </>
  );
}
