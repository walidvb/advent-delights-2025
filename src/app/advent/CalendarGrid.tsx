'use client';

import type { PlayStart } from '@/lib/track';
import { CalendarCard } from './CalendarCard';
import { gridOffset, type Span } from './reveal';
import { sweepStep } from './swap-pop';
import { Day } from './types';

interface CalendarGridProps {
  span: Span;
  days: Day[];
  revealedIndices: Set<number>;
  /** The Day the shared player has on, if it is one of these. */
  playingIndex: number | null;
  /** Whether the shared player is playing, rather than paused. */
  isPlaying: boolean;
  selectedIndex: number;
  onReveal: (index: number) => void;
  onPlay: (index: number, how: Extract<PlayStart, 'click' | 'open'>) => void;
  onHover: (day: Day | null, event: React.MouseEvent | null) => void;
  onMobileSelect: (day: Day) => void;
}


export function CalendarGrid({
  span,
  days,
  revealedIndices,
  playingIndex,
  isPlaying,
  selectedIndex,
  onReveal,
  onPlay,
  onHover,
  onMobileSelect,
}: CalendarGridProps) {
  const offset = gridOffset(span);
  return (
    <div className="overflow-auto px-2 sm:px-6 py-4">
      <div className="grid grid-cols-7 gap-1 sm:gap-4">
        {offset > 0 && (
          <div aria-hidden style={{ gridColumn: `span ${offset}` }} />
        )}
        {days.map((day, index) => (
          <CalendarCard
            key={day.dayIndex}
            day={day}
            isRevealed={revealedIndices.has(day.dayIndex)}
            isCurrent={playingIndex === day.dayIndex}
            isPlaying={isPlaying}
            isSelected={selectedIndex === day.dayIndex}
            onReveal={() => onReveal(day.dayIndex)}
            onPlay={(how) => onPlay(day.dayIndex, how)}
            onHover={onHover}
            onMobileSelect={() => onMobileSelect(day)}
            entranceDelay={index * 0.05}
            swapStep={sweepStep(offset + index)}
          />
        ))}
      </div>
    </div>
  );
}
