'use client';

import Link from 'next/link';
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { VariantSwitch } from './VariantSwitch';
import { useAdventDay } from './AdventDayContext';
import { CalendarAbout, CandyCaneCursor } from './CalendarAbout';
import { cn } from '@/lib/utils';

/** Red and white stripes showing through the letters, with a dark cartoon outline. */
const candyCaneText: CSSProperties = {
  backgroundImage: 'repeating-linear-gradient(-45deg, #e0313b 0 4.5px, #fffaf3 4.5px 9px)',
  backgroundSize: '12.728px 12.728px',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
  WebkitTextStroke: '0.75px #3a1414',
  filter: 'drop-shadow(0 2px 0 rgba(58, 20, 20, 0.35))',
};

/** What the header says about the Calendar itself. */
export interface CalendarIdentityCopy {
  name: string;
  description: string;
  /** The Curator's logo, shown in place of the name; null for none. */
  logoUrl: string | null;
}

/**
 * The Calendar on the left (its logo or its name, opening its description),
 * the Variant switch in the middle, the platform on the right. On a phone the
 * switch drops to its own row under the other two.
 */
export function Header({ identity }: { identity: CalendarIdentityCopy }) {
  const { mood, variants } = useAdventDay();
  const reduceMotion = useReducedMotion();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [hovering, setHovering] = useState<{ x: number; y: number } | null>(null);
  const ink = mood === 'light' ? 'text-zinc-900' : 'text-white';
  const scriptShadow = { textShadow: '0px .5px 0px currentColor, 0.5px 0px 0px currentColor' };
  const cell = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);

  // The name shrinks to fit its column rather than running under the switch:
  // measured at its full size, scaled down by however much it overflows. A
  // name so long it would drop below 14px is cut off with an ellipsis instead.
  useLayoutEffect(() => {
    const box = cell.current;
    const text = nameRef.current;
    if (!box || !text) return;
    const fit = () => {
      text.style.fontSize = '';
      const full = parseFloat(getComputedStyle(text).fontSize);
      const overflow = text.scrollWidth / box.clientWidth;
      if (overflow > 1) text.style.fontSize = `${Math.max(14, Math.floor(full / overflow))}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    // The width changes once the web font has loaded.
    document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, [identity.name]);

  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-6 py-4 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:py-8">
      <div ref={cell} className="min-w-0">
      <button
        type="button"
        onClick={() => setAboutOpen(true)}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setHovering({ x: e.clientX, y: e.clientY })}
        onPointerLeave={() => setHovering(null)}
        aria-label={`About ${identity.name}`}
        className={cn(
          'block max-w-full text-left [@media(pointer:fine)]:cursor-none',
          ink,
        )}
      >
        {identity.logoUrl ? (
          // A Curator's upload, served from our own `/cover/` route.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={identity.logoUrl}
            alt={identity.name}
            className="max-h-14 max-w-full object-contain md:max-h-20"
          />
        ) : (
          <motion.span
            ref={nameRef}
            className="block truncate py-1 text-2xl leading-tight font-black md:text-4xl"
            style={candyCaneText}
            // The stripes creep sideways, one stripe pair per loop.
            animate={reduceMotion ? undefined : { backgroundPosition: ['0px 0px', '12.728px 0px'] }}
            transition={{ duration: 6, ease: 'linear', repeat: Infinity }}
          >
            {identity.name}
          </motion.span>
        )}
      </button>
      </div>

      {variants.length > 1 && (
        <div className="col-span-2 row-start-2 justify-self-center md:col-span-1 md:col-start-2 md:row-start-1">
          <VariantSwitch />
        </div>
      )}

      <Link
        href="/"
        className={cn(
          'justify-self-end font-title text-4xl font-light italic whitespace-nowrap select-none md:col-start-3 md:text-5xl',
          ink,
        )}
        style={scriptShadow}
        onDoubleClick={() => {
          localStorage.clear();
          window.location.reload();
        }}
      >
        Advent Delights
      </Link>

      {hovering && !aboutOpen && <CandyCaneCursor start={hovering} />}
      <CalendarAbout identity={identity} isOpen={aboutOpen} onClose={() => setAboutOpen(false)} />
    </header>
  );
}
