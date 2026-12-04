'use client';

import { useState, type CSSProperties } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useDealtDays, VariantPill, type PeekDay, type PeekVariant } from './PeekGrid';
import { cn } from '@/lib/utils';

// Client-only, as on the landing page: react-player fails hydration otherwise.
const ReactPlayer = dynamic(() => import('react-player'), { ssr: false });

const DAYS = 24;

/**
 * The 404 page: a close look at a Calendar, Days 1 to 24 around a door that
 * isn't there.
 *
 * The Days are the landing page's peek pool, dealt afresh on each visit, and
 * each one plays when picked. Nothing plays until then — there is no muted
 * autoplay here, since the page is a dead end rather than a pitch.
 *
 * The empty door is pinned to the middle of the screen and the grid tilts
 * around it. A cell is sized off the taller of the screen's two sides so the
 * grid always runs past every edge.
 */
export default function NotFound() {
  const days = useDealtDays();
  const [variant, setVariant] = useState<PeekVariant>('light');
  const [playing, setPlaying] = useState<number | null>(null);
  const light = variant === 'light';

  const track = playing === null ? undefined : days[playing]?.[variant];

  return (
    <main
      className={cn(
        'relative h-dvh overflow-clip bg-cover bg-center bg-no-repeat',
        // The grid's centre, measured from its top-left corner: two cells and two gaps, plus half a cell.
        '[--c:calc(2*(var(--cell)+var(--gap))+var(--cell)/2)] [--cell:82vw] [--gap:calc(var(--cell)*.07)]',
        'sm:[--cell:max(clamp(310px,42vh,400px),22vw)]',
        light ? 'text-zinc-900' : 'text-zinc-50',
      )}
      style={{ backgroundImage: `url(${light ? '/light.webp' : '/dark.webp'})` }}
    >
      <div
        className="absolute top-[52%] left-1/2 grid origin-[var(--c)_var(--c)] grid-cols-[repeat(5,var(--cell))] gap-(--gap)"
        style={{ transform: 'translate(calc(-1 * var(--c)), calc(-1 * var(--c))) rotate(-3.5deg)' }}
      >
        {/* First in the DOM so readers reach "Not found" before the Days; the grid places it in the middle. */}
        <MissingDoor light={light} showTip={playing === null} />
        {Array.from({ length: DAYS }, (_, i) => (
          <Day
            key={i}
            n={i + 1}
            day={days[i]}
            variant={variant}
            playing={i === playing}
            onClick={() => setPlaying((p) => (p === i ? null : i))}
          />
        ))}
      </div>

      {/* The edges fall away into the backdrop, so the eye lands on the middle. */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `linear-gradient(var(--scrim), transparent 150px),
            radial-gradient(ellipse 75% 70% at 50% 52%, transparent 55%, color-mix(in srgb, var(--scrim) 70%, transparent))`,
          ['--scrim' as string]: light ? 'rgb(238 242 248)' : 'rgb(12 28 34)',
        }}
      />

      {/* Clicks pass through to the top row of Days, except on the header's own controls. */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between p-5 *:pointer-events-auto sm:px-8 sm:py-6">
        <Link
          href="/"
          className="font-title text-4xl leading-none font-light italic sm:text-[44px]"
          style={{ textShadow: '0px .5px 0px currentColor, 0.5px 0px 0px currentColor' }}
        >
          Advent Delights
        </Link>
        <div className="flex items-center gap-5">
          <Link
            href="/sign-in"
            className={cn('hidden text-sm font-medium sm:block', light ? 'text-zinc-600' : 'text-zinc-400')}
          >
            Sign in
          </Link>
          <VariantPill variant={variant} onChange={setVariant} />
        </div>
      </header>

      {track && (
        <div className="hidden">
          <ReactPlayer
            url={track.url}
            playing
            width="0"
            height="0"
            onEnded={() => setPlaying((p) => (p === null ? null : (p + 1) % DAYS))}
          />
        </div>
      )}
    </main>
  );
}

function Day({
  n,
  day,
  variant,
  playing,
  onClick,
}: {
  n: number;
  day: PeekDay | undefined;
  variant: PeekVariant;
  playing: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={day ? `Day ${n}, selected by ${day.by}${playing ? ', playing' : ''}` : `Day ${n}`}
      className={cn(
        'relative aspect-square w-(--cell) cursor-pointer drop-shadow-[0_10px_24px_rgba(0,0,0,.22)] transition-transform duration-200 hover:scale-[1.03]',
        // Above the 404, so the tooltip is never under its frosted glass.
        playing && 'z-[4]',
      )}
    >
      <span
        className={cn(
          'absolute inset-0 overflow-hidden rounded-[calc(var(--cell)*.05)]',
          playing &&
            cn(
              'outline-[3px] outline-offset-[-3px]',
              variant === 'light' ? 'outline-zinc-900' : 'outline-zinc-100',
            ),
        )}
      >
        {/* Only the playing cover is sharp, as on the landing page. */}
        {day && (
          <span
            className={cn(
              'absolute bg-zinc-300 bg-cover bg-center bg-no-repeat transition-[filter] duration-[250ms]',
              playing ? 'inset-0' : '-inset-4',
            )}
            style={{
              backgroundImage: `url(${day[variant].cover})`,
              filter: playing ? 'none' : 'blur(18px) saturate(.7)',
            }}
          />
        )}
      </span>

      <span className="absolute right-[calc(var(--cell)*.06)] bottom-[calc(var(--cell)*.03)] z-[1] text-[length:calc(var(--cell)*.15)] font-bold text-zinc-100 [text-shadow:2px_2px_0_rgb(0,0,0)]">
        {n}
      </span>

      {playing && day && <Tip label={day.by} />}
    </button>
  );
}

/** The door that isn't there: a dashed outline, frosted, with the way home inside. */
function MissingDoor({ light, showTip }: { light: boolean; showTip: boolean }) {
  return (
    // The middle of the 5 × 5 grid: Days 1–12 flow in before it, 13–24 after.
    <div className="relative z-[3] col-start-3 row-start-3 aspect-square w-(--cell) scale-[1.04] drop-shadow-[0_18px_40px_rgba(0,0,0,.3)]">
      <span
        className={cn(
          'absolute inset-0 rounded-[calc(var(--cell)*.05)] border-[2.5px] border-dashed shadow-[inset_0_4px_18px_rgba(0,0,0,.18)] backdrop-blur-[14px]',
          light ? 'border-zinc-900/50 bg-white/60' : 'border-zinc-50/50 bg-zinc-900/60',
        )}
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-[calc(var(--cell)*.03)] text-center">
        <span aria-hidden className="text-[length:calc(var(--cell)*.3)] leading-[.9] font-bold tracking-[-.03em]">
          404
        </span>
        <h1
          className={cn(
            'mb-[calc(var(--cell)*.04)] text-[length:calc(var(--cell)*.075)] leading-[1.1] font-light',
            light ? 'text-zinc-700' : 'text-zinc-300',
          )}
        >
          Not found
        </h1>
        <Link
          href="/"
          className={cn(
            'rounded-full px-[1.3em] py-[.7em] text-[length:calc(var(--cell)*.046)] font-medium shadow-[0_6px_20px_rgba(0,0,0,.18)] transition-opacity hover:opacity-90',
            light ? 'bg-zinc-900 text-zinc-50' : 'bg-zinc-50 text-zinc-900',
          )}
        >
          Go home
        </Link>
      </div>
      {showTip && <Tip label="nobody" delayed />}
    </div>
  );
}

/** The landing page's "selected by" tooltip, scaled with the cell. */
function Tip({ label, delayed }: { label: string; delayed?: boolean }) {
  const style: CSSProperties | undefined = delayed ? { animationDelay: '.7s' } : undefined;
  return (
    <span className="text-[length:calc(var(--cell)*.065)]">
      <span
        style={style}
        className="absolute bottom-[calc(100%+var(--cell)*.03)] left-1/2 z-[4] size-[.6em] origin-[50%_120%] animate-tip-pop rounded-[1px] bg-zinc-900"
      />
      <span
        style={style}
        className="absolute bottom-[calc(100%+var(--cell)*.045)] left-1/2 z-[4] flex origin-[50%_120%] animate-tip-pop flex-col items-center gap-px rounded-[.6em] bg-zinc-900 px-[1em] py-[.45em] whitespace-nowrap text-zinc-50 shadow-[0_10px_26px_rgba(0,0,0,.38)]"
      >
        <span className="font-mono text-[.5em] tracking-[.14em] text-white/55 uppercase">selected by</span>
        <span className="leading-[1.15] font-medium">{label}</span>
      </span>
    </span>
  );
}
