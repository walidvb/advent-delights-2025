'use client';

import { motion } from 'motion/react';
import { useId, useMemo } from 'react';
import { TrackVariant } from './types';

/** Where a door stands: a peek through a small window, opening, or open. */
export type MaskState = 'initial' | 'revealing' | 'revealed';

interface MaskedCoverProps {
  dayIndex: number;
  variant: TrackVariant;
  /** Drawn behind the window; `fallbackColor` stands in when there is none. */
  coverImage?: string;
  fallbackColor?: string;
  state: MaskState;
  /** How long the window waits before growing in from nothing on mount. */
  entranceDelay?: number;
}

interface MaskRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function generateMaskRect(dayNumber: number, variant: TrackVariant): MaskRect {
  let seed = dayNumber * 123.456;
  const rand = () => {
    seed += 1;
    if (variant === 'light') {
      seed += 1;
    }
    return pseudoRandom(seed);
  };

  const maxArea = 500;
  const minDim = 10;
  const maxDim = 30;

  const width = minDim + rand() * (maxDim - minDim);
  const maxHeight = Math.min(maxDim, maxArea / width);
  const height = minDim + rand() * Math.max(0, maxHeight - minDim);

  const padding = 25;
  const maxX = 100 - width - padding;
  const maxY = 100 - height - padding;
  const x = padding + rand() * (maxX - padding);
  const y = padding + rand() * (maxY - padding);

  return { x, y, width, height };
}

/**
 * A Day's cover seen through a small rectangular window, placed per Day and
 * Variant. Revealing grows the window until it uncovers the whole cover. The
 * blurred backdrop around the window is the caller's to draw.
 */
export function MaskedCover({
  dayIndex,
  variant,
  coverImage,
  fallbackColor,
  state,
  entranceDelay = 0,
}: MaskedCoverProps) {
  const maskId = useId();
  const maskRect = useMemo(() => generateMaskRect(dayIndex + 1, variant), [dayIndex, variant]);
  const shouldMask = state !== 'revealed';

  const aspectRatio = maskRect.width / maskRect.height;
  const centerX = maskRect.x + maskRect.width / 2;
  const centerY = maskRect.y + maskRect.height / 2;

  const phase1Width = maskRect.width * 1.5;
  const phase1Height = maskRect.height * 1.5;
  const phase1X = centerX - phase1Width / 2;
  const phase1Y = centerY - phase1Height / 2;

  const finalSize = 200;
  const finalWidth = aspectRatio >= 1 ? finalSize : finalSize * aspectRatio;
  const finalHeight = aspectRatio >= 1 ? finalSize / aspectRatio : finalSize;
  const finalX = centerX - finalWidth / 2 - 50;
  const finalY = centerY - finalHeight / 2 - 50;

  const maskVariants = {
    entrance: {
      x: centerX,
      y: centerY,
      width: 0,
      height: 0,
    },
    initial: {
      x: maskRect.x,
      y: maskRect.y,
      width: maskRect.width,
      height: maskRect.height,
    },
    revealing: {
      x: [maskRect.x, phase1X, finalX],
      y: [maskRect.y, phase1Y, finalY],
      width: [maskRect.width, phase1Width, finalWidth + 100],
      height: [maskRect.height, phase1Height, finalHeight + 100],
    },
    revealed: {
      x: finalX,
      y: finalY,
      width: finalWidth + 100,
      height: finalHeight + 100,
    },
  };

  const entranceTransition = {
    duration: 0.5,
    delay: entranceDelay,
    ease: [0.22, 1, 0.36, 1] as const,
  };

  const revealTransition = {
    duration: 0.5,
    times: [0, 0.35, 1],
    ease: 'easeInOut' as const,
  };

  return (
    <motion.div
      className="absolute inset-0"
      animate={{ scale: state === 'initial' ? 1.1 : 1 }}
      transition={{ duration: 0.3, ease: 'easeInOut' }}
    >
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width="100" height="100" fill="black" />
            <motion.rect
              fill="white"
              initial="entrance"
              animate={state}
              variants={maskVariants}
              transition={state === 'initial' ? entranceTransition : revealTransition}
            />
          </mask>
        </defs>
        {coverImage ? (
          <image
            href={coverImage}
            x="0"
            y="0"
            width="100"
            height="100"
            preserveAspectRatio="xMidYMid slice"
            mask={shouldMask ? `url(#${maskId})` : undefined}
          />
        ) : (
          <rect
            x="0"
            y="0"
            width="100"
            height="100"
            fill={fallbackColor}
            mask={shouldMask ? `url(#${maskId})` : undefined}
          />
        )}
      </svg>
    </motion.div>
  );
}
