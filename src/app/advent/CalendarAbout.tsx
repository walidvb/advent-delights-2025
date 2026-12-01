'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { CalendarIdentityCopy } from './Header';

/**
 * The Calendar's description, opened from its name in the header. Says what
 * the Curator wrote; a Calendar with no description says what the thing is.
 */
export function CalendarAbout({
  identity,
  isOpen,
  onClose,
}: {
  identity: CalendarIdentityCopy;
  isOpen: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendar-about-title"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[85vh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-2xl bg-white p-6 text-zinc-900 shadow-xl md:p-8"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute top-3 right-3 cursor-pointer p-2 text-zinc-400 hover:text-zinc-900"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {identity.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={identity.logoUrl} alt="" className="max-h-24 self-start object-contain" />
            )}
            <h2 id="calendar-about-title" className="pr-8 text-2xl font-semibold">
              {identity.name}
            </h2>
            <p className="leading-relaxed whitespace-pre-line text-zinc-600">
              {identity.description ||
                'A musical advent calendar: every day until Christmas Eve, a new door opens on a track picked by a friend.'}
            </p>

            <p className="mt-2 text-xs text-zinc-400">
              An{' '}
              <Link href="/" className="underline hover:text-zinc-700">
                Advent Delights
              </Link>{' '}
              calendar.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Where on the drawing the pointer actually points: the tip of the crook. */
const HOTSPOT = { x: 7, y: 14 };

/**
 * A question mark bent out of a candy cane, following the pointer in place of
 * the system cursor while it is over the Calendar's name. Drawn rather than
 * set as a CSS cursor because a cursor image can't move: this one sways a
 * little and its stripes creep along the cane.
 */
export function CandyCaneCursor({ start }: { start: { x: number; y: number } }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (ref.current) {
        ref.current.style.transform = `translate(${e.clientX - HOTSPOT.x}px, ${e.clientY - HOTSPOT.y}px)`;
      }
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, []);

  // The cane's spine: the crook, the curl back to the middle, the stem.
  const cane = 'M7 15 C7 7.5 12.5 4 19 4 C26 4 30.5 8.5 30.5 14.5 C30.5 20 26.5 22.5 22.5 25 C20 26.6 19 28.5 19 32.5';

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed top-0 left-0 z-[60]"
      style={{ transform: `translate(${start.x - HOTSPOT.x}px, ${start.y - HOTSPOT.y}px)` }}
    >
      <svg
        width="36"
        height="50"
        viewBox="0 0 38 52"
        className="candy-cane-cursor overflow-visible drop-shadow-[0_2px_1px_rgba(0,0,0,.25)]"
      >
        {/* Outline, then the white cane, then red stripes that creep along it. */}
        <path d={cane} fill="none" stroke="#3a1414" strokeWidth="9.5" strokeLinecap="round" />
        <path d={cane} fill="none" stroke="#fffaf3" strokeWidth="7" strokeLinecap="round" />
        <path
          d={cane}
          fill="none"
          stroke="#e0313b"
          strokeWidth="7"
          strokeDasharray="3.5 4"
          className="candy-cane-stripes"
        />
        {/* A glint down the cane, for the sugar-glass look. */}
        <path
          d="M10 12.5 C11.5 8.5 15 6.5 19 6.5"
          fill="none"
          stroke="white"
          strokeOpacity=".75"
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        {/* The dot: a peppermint. */}
        <g className="candy-cane-mint" style={{ transformOrigin: '19px 43px' }}>
          <circle cx="19" cy="43" r="5.6" fill="#fffaf3" stroke="#3a1414" strokeWidth="1.6" />
          <path
            d="M19 43 L19 37.6 A5.4 5.4 0 0 1 23.7 40.3 Z M19 43 L24.1 44.8 A5.4 5.4 0 0 1 20.6 48.2 Z M19 43 L15.2 46.8 A5.4 5.4 0 0 1 13.8 41.6 Z"
            fill="#e0313b"
          />
          <circle cx="17.2" cy="40.8" r="1" fill="white" fillOpacity=".8" />
        </g>
      </svg>
    </div>
  );
}
