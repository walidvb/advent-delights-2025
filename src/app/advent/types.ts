import type { Span } from './reveal';

import type { MediaRef } from '@cucu/media/core';

export type TrackVariant = 'light' | 'heavy' | 'track';

/**
 * How the Calendar looks: its background and ink. `light` and `heavy` each
 * carry their own; the neutral `track` follows the viewer's colour scheme.
 */
export type Mood = 'light' | 'dark';

/**
 * Which Calendar the viewer is looking at: its Slug, its span, and its
 * Variants. The Slug keys the browser's record of which Days have been
 * opened; the span (year and start) decides which Days have revealed; the Variants decide
 * whether there is anything to switch between.
 */
export interface CalendarIdentity {
  slug: string;
  span: Span;
  /** The Calendar's Variants, in order; the first is shown on arrival. */
  variants: TrackVariant[];
}

/**
 * One piece of music: where to hear it, who made it, what it's called, why the
 * Contributor chose it, and where to buy it. Always a link to somewhere else —
 * nothing is hosted here.
 */
export interface Track {
  url: string;
  trackName: string;
  artistName: string;
  description: string;
  buyLink: string;
  coverImage: string;
  /** What the player needs to play it: for Bandcamp, the stream rather than the page. */
  media: MediaRef;
}

/**
 * A position in the Calendar, from 1 (26 Days from 2026, 25 before), holding one Track per Variant.
 *
 * Tracks are keyed by Variant rather than kept in prefixed fields, so a
 * consumer reads `day.tracks[variant]` instead of branching field by field.
 * The map is partial and carries no count: a Day may hold one Track, two, or
 * none at all when nobody has claimed it.
 */
export interface Day {
  dayIndex: number;
  creditedTo: string;
  contributorLink: string;
  /** Bare Instagram handle, or empty. */
  contributorInstagram: string;
  tracks: Partial<Record<TrackVariant, Track>>;
}

/**
 * Someone who made a Submission. Contributors have no accounts: the name is
 * free text they typed, and the link to themselves is optional.
 */
export interface Contributor {
  name: string;
  link: string;
  /** Bare Instagram handle, or empty. */
  instagram: string;
}
