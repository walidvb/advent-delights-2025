/* eslint-disable @next/next/no-img-element */
'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Info } from 'lucide-react';
import { useAdventDay } from './AdventDayContext';
import { Day } from './types';
import { MaskedCover } from './MaskedCover';

interface MobileHeroProps {
  day: Day;
  isRevealed: boolean;
  isPlaying: boolean;
  /** Open this Day's door and start it playing. */
  onOpen: () => void;
  onPlay: () => void;
  onInfo: () => void;
  /** -1 for the Day before, 1 for the Day after. */
  onStep: (direction: -1 | 1) => void;
}

const SWIPE_DISTANCE = 60;

/** How long the window takes to grow over the cover once the door is opened. */
const REVEAL_MS = 600;

const noop = () => () => {};

/**
 * The selected Day, large, above the grid on a phone. Today's Day on arrival;
 * the grid below pages through the others. Sealed until opened, like its door.
 */
export function MobileHero({
  day,
  isRevealed,
  isPlaying,
  onOpen,
  onPlay,
  onInfo,
  onStep,
}: MobileHeroProps) {
  const { currentDayIndex, variant } = useAdventDay();
  const reduceMotion = useReducedMotion();
  // Which doors are open lives in the browser, so the server can't draw the
  // hero's state: it draws an empty square, and the browser fills it in.
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const track = day.tracks[variant];
  const isLocked = hydrated && day.dayIndex > currentDayIndex;
  const isSealed = hydrated && !isLocked && !isRevealed;
  const isOpen = hydrated && isRevealed;
  // The door opens (and plays) on the tap itself; the window then grows over
  // the cover before the track's details show.
  const [revealingIndex, setRevealingIndex] = useState<number | null>(null);
  const isRevealing = revealingIndex === day.dayIndex;
  const handleOpen = () => {
    const index = day.dayIndex;
    setRevealingIndex(index);
    setTimeout(() => setRevealingIndex((current) => (current === index ? null : current)), REVEAL_MS);
    onOpen();
  };

  // A horizontal swipe steps through the Days; vertical stays the page's scroll.
  const swipeStart = useRef<number | null>(null);
  // The tap that ends a swipe must not also open the door being left.
  const didSwipe = useRef(false);
  const handlePointerDown = (event: React.PointerEvent) => {
    swipeStart.current = event.clientX;
    didSwipe.current = false;
  };
  const handlePointerUp = (event: React.PointerEvent) => {
    if (swipeStart.current === null) return;
    const distance = event.clientX - swipeStart.current;
    swipeStart.current = null;
    if (Math.abs(distance) <= SWIPE_DISTANCE) return;
    didSwipe.current = true;
    onStep(distance < 0 ? 1 : -1);
  };
  const handleClickCapture = (event: React.MouseEvent) => {
    if (!didSwipe.current) return;
    didSwipe.current = false;
    event.stopPropagation();
    event.preventDefault();
  };

  // A tap lower down in the grid swaps this Day: bring it back into view.
  const heroRef = useRef<HTMLDivElement>(null);
  const shownIndex = useRef(day.dayIndex);
  useEffect(() => {
    if (shownIndex.current === day.dayIndex) return;
    shownIndex.current = day.dayIndex;
    const hero = heroRef.current;
    if (hero && hero.getBoundingClientRect().top < 0) {
      hero.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }, [day.dayIndex, reduceMotion]);

  return (
    <div ref={heroRef} className="scroll-mt-2 px-2 pb-2 md:hidden">
      <motion.div
        className="relative aspect-square w-full overflow-hidden rounded-xl bg-zinc-900/25 backdrop-blur-2xl"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => (swipeStart.current = null)}
        onClickCapture={handleClickCapture}
        style={{ originY: 0.85, touchAction: 'pan-y' }}
        animate={
          isSealed && !reduceMotion
            ? { rotate: [0, -3, 2, -1, 0] }
            : { rotate: 0 }
        }
        transition={
          isSealed && !reduceMotion
            ? { duration: 0.9, ease: 'easeInOut', repeat: Infinity, repeatDelay: 2.6 }
            : { duration: 0.2 }
        }
      >
        <AnimatePresence initial={false}>
          <motion.div
            key={`${day.dayIndex}-${variant}`}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="absolute inset-0"
          >
            {track?.coverImage && hydrated && !isLocked && (
              <>
                {(isSealed || isRevealing) && (
                  <img
                    src={track.coverImage}
                    alt=""
                    draggable={false}
                    className="absolute inset-0 h-full w-full object-cover"
                    style={{ filter: 'blur(40px)', transform: 'scale(1.15)' }}
                  />
                )}
                <MaskedCover
                  dayIndex={day.dayIndex}
                  variant={variant}
                  coverImage={track.coverImage}
                  state={isRevealing ? 'revealing' : isOpen ? 'revealed' : 'initial'}
                />
              </>
            )}
          </motion.div>
        </AnimatePresence>

        {isLocked && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="rounded-full bg-white/90 px-4 py-1.5 text-sm font-medium text-zinc-700">
              Not open yet
            </span>
          </div>
        )}

        {isSealed && (
          <button
            onClick={handleOpen}
            className="absolute inset-0 flex items-end justify-center pb-6"
          >
            <span className="rounded-full bg-white px-4 py-1.5 text-sm font-medium text-zinc-800 shadow-sm">
              Tap to open
            </span>
          </button>
        )}

        {isOpen && !isLocked && !isRevealing && (
          <>
            {/* Empty on a Self-filled Calendar, which credits nobody. */}
            {day.creditedTo && (
              <span className="absolute left-3 top-3 max-w-[70%] truncate rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-zinc-800">
                from {day.creditedTo}
              </span>
            )}
            {track && (
              <button
                onClick={onInfo}
                aria-label="About this track"
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-zinc-800"
              >
                <Info className="h-5 w-5" />
              </button>
            )}
            {track ? (
              <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 bg-linear-to-t from-black/70 to-transparent px-4 pb-4 pt-12 text-white">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-xl font-bold leading-tight tracking-tight">
                    {track.trackName}
                  </p>
                  <p className="truncate text-sm">by {track.artistName}</p>
                </div>
                <button
                  onClick={onPlay}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-zinc-900 shadow-md"
                >
                  {isPlaying ? (
                    <PauseIcon className="h-6 w-6" />
                  ) : (
                    <PlayIcon className="ml-0.5 h-6 w-6" />
                  )}
                </button>
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="rounded-full bg-white/90 px-4 py-1.5 text-sm font-medium text-zinc-700">
                  Nobody filled this one
                </span>
              </div>
            )}
          </>
        )}
      </motion.div>
    </div>
  );
}

function PlayIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
    </svg>
  );
}
