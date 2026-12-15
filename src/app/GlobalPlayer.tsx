"use client"

import { createContext, useContext, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { X } from "lucide-react"
import type { MediaRef } from "@cucu/media/core"
import {
  MediaEngine,
  type MediaEngineHandle,
  type Progress,
} from "@cucu/media/react"
import { refreshStreamAction } from "./advent/actions"
import type { Day, TrackVariant } from "./advent/types"
import { instagramUrl } from "@/lib/instagram"
import { track, type PlayStart } from "@/lib/track"

/** One Track in a queue, with who chose it and where it sits. */
export type QueueItem = {
  media: MediaRef
  cover: string
  title: string
  artist: string
  buyLink: string
  /** Who submitted it: empty on a Self-filled Calendar. */
  by: { name: string; link: string; instagram: string }
  /** `day` counts from 1. */
  calendar: { slug: string; name: string; day: number; variant: TrackVariant }
}

/** The queue entry for a Day's Track in `variant`, or null when it holds none. */
export function queueItem(
  calendar: { slug: string; name: string },
  day: Day,
  variant: TrackVariant,
): QueueItem | null {
  const track = day.tracks[variant]
  if (!track) return null
  return {
    media: track.media,
    cover: track.coverImage,
    title: track.trackName,
    artist: track.artistName,
    buyLink: track.buyLink,
    by: {
      name: day.creditedTo,
      link: day.contributorLink,
      instagram: day.contributorInstagram,
    },
    calendar: { ...calendar, day: day.dayIndex + 1, variant },
  }
}

type PlayerApi = {
  /** The Track on now, or null when nothing has been started. */
  current: QueueItem | null
  playing: boolean
  /** Starts `queue` at `index`; the bar then steps through it. */
  play: (queue: QueueItem[], index: number, how: Extract<PlayStart, "click" | "open">) => void
  toggle: () => void
}

const PlayerContext = createContext<PlayerApi | null>(null)

export function usePlayer() {
  const player = useContext(PlayerContext)
  if (!player) throw new Error("usePlayer needs a PlayerProvider")
  return player
}

/**
 * The one player and footer of the whole site, mounted in the root layout so the
 * music carries on while a visitor moves between pages. Anything that wants
 * sound hands it a queue; the bar appears while there is one.
 */
export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [state, setState] = useState<{
    queue: QueueItem[]
    index: number
  } | null>(null)
  const [playing, setPlaying] = useState(false)

  const current = state ? state.queue[state.index] : null

  // Every Track the bar starts is counted as a play of its Day, with how it started.
  const countPlay = (item: QueueItem | undefined, how: PlayStart) => {
    if (item) {
      track(item.calendar.slug, "play", {
        day: item.calendar.day,
        variant: item.calendar.variant,
        detail: how,
      })
    }
  }

  const go = (index: number, how: PlayStart) => {
    setState((s) => s && { ...s, index })
    setPlaying(true)
    countPlay(state?.queue[index], how)
  }

  const next = (how: Extract<PlayStart, "skip" | "auto">) => {
    if (!state) return
    if (state.index === state.queue.length - 1) setPlaying(false)
    else go(state.index + 1, how)
  }

  const previous = () => {
    if (state) go((state.index - 1 + state.queue.length) % state.queue.length, "skip")
  }

  const api: PlayerApi = {
    current,
    playing,
    play: (queue, index, how) => {
      setState({ queue, index })
      setPlaying(true)
      countPlay(queue[index], how)
    },
    toggle: () => setPlaying((p) => !p),
  }

  return (
    <PlayerContext.Provider value={api}>
      {/* While the bar is up, the page ends above it. */}
      <div className={current ? "pb-16" : undefined}>{children}</div>
      <PlayerBar
        pathname={pathname}
        current={current}
        playing={playing}
        onToggle={api.toggle}
        onStop={() => setPlaying(false)}
        onNext={next}
        onPrevious={previous}
        onClose={() => {
          setState(null)
          setPlaying(false)
        }}
      />
    </PlayerContext.Provider>
  )
}

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0")}`

function PlayerBar({
  pathname,
  current,
  playing,
  onToggle,
  onStop,
  onNext,
  onPrevious,
  onClose,
}: {
  pathname: string
  current: QueueItem | null
  playing: boolean
  onToggle: () => void
  onStop: () => void
  /** `auto` when the Track ended or failed, `skip` when the listener asked. */
  onNext: (how: Extract<PlayStart, "skip" | "auto">) => void
  onPrevious: () => void
  onClose: () => void
}) {
  const engineRef = useRef<MediaEngineHandle>(null)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [seeking, setSeeking] = useState(false)
  const [buffering, setBuffering] = useState(false)

  // The player reports buffering mid-track, but says nothing while a new Track
  // first loads, so a Track also counts as loading until it has played a moment.
  const trackKey = current
    ? `${current.calendar.slug}:${current.calendar.day}:${current.calendar.variant}`
    : null
  const [startedKey, setStartedKey] = useState<string | null>(null)
  const loading = playing && (buffering || startedKey !== trackKey)

  // While playing, the tab says what's on; the page's own title comes back on pause.
  const title = current?.title
  const artist = current?.artist
  const curator = current?.by.name
  useEffect(() => {
    if (!playing || !current) return
    const pageTitle = document.title
    const track = [artist, title].filter(Boolean).join(" - ")
    document.title = `🔊 ${[curator, track].filter(Boolean).join(": ")}`
    return () => {
      document.title = pageTitle
    }
  }, [playing, current, curator, artist, title])

  // Every Track has failed in a row: stop rather than skip round forever.
  const failures = useRef(0)
  const handleError = () => {
    failures.current += 1
    if (failures.current >= 25) {
      failures.current = 0
      onStop()
    } else {
      onNext("auto")
    }
  }

  const handleProgress = (state: Progress) => {
    failures.current = 0
    if (state.playedSeconds > 0) setStartedKey(trackKey)
    if (seeking) return
    setProgress(state.played)
    setDuration(state.duration)
  }

  // Pointer events, so a scrub on a phone lands too.
  const commitSeek = (
    e:
      | React.PointerEvent<HTMLInputElement>
      | React.KeyboardEvent<HTMLInputElement>,
  ) => {
    // e.g. the keyup of the Tab that focused the scrubber
    if (!seeking) return
    setSeeking(false)
    engineRef.current?.seekTo(parseFloat(e.currentTarget.value) / 100)
  }

  if (!current) return null

  const showCalendar = pathname !== `/calendar/${current.calendar.slug}`

  return (
    <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-zinc-200 bg-white/95 text-zinc-900 backdrop-blur-sm">
      <>
        <MediaEngine
          ref={engineRef}
          media={current.media}
          playing={playing}
          onProgress={handleProgress}
          onEnded={() => onNext("auto")}
          onBuffering={setBuffering}
          onError={handleError}
          refreshStream={() =>
            refreshStreamAction(
              current.calendar.slug,
              current.calendar.day,
              current.calendar.variant,
            )
          }
        />
        <div className="flex h-16 items-center gap-3 px-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={current.cover}
            alt=""
            className="size-10 shrink-0 rounded object-cover"
          />
          <div
            className="flex min-w-0 flex-1 flex-col text-sm sm:w-1/4 sm:flex-none"
            onClickCapture={(event) => {
              // A Contributor's page or Instagram: a link that leaves the site.
              const link = (event.target as Element).closest("a")
              if (link && link.host !== location.host) {
                track(current.calendar.slug, "outbound", {
                  day: current.calendar.day,
                  detail: link.host,
                })
              }
            }}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate font-medium">{current.title}</span>
              {current.buyLink && (
                <a
                  href={current.buyLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Buy on Bandcamp"
                  className="shrink-0"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/bandcamp-button-circle-line-green/bandcamp-button-circle-line-green-128.png"
                    alt=""
                    className="size-3.5"
                  />
                </a>
              )}
            </span>
            <span className="truncate text-zinc-600">
              {current.artist}
              {current.by.name && (
                <>
                  {" · by "}
                  {current.by.link || current.by.instagram ? (
                    <a
                      href={current.by.link || instagramUrl(current.by.instagram)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      {current.by.name}
                    </a>
                  ) : (
                    current.by.name
                  )}
                </>
              )}
              {showCalendar && (
                <>
                  {" · "}
                  <Link
                    href={`/calendar/${current.calendar.slug}`}
                    className="underline"
                  >
                    {current.calendar.name}
                  </Link>
                </>
              )}
            </span>
          </div>

          <button
            type="button"
            onClick={onPrevious}
            aria-label="Previous track"
            className="flex size-11 cursor-pointer items-center justify-center rounded-full"
          >
            <PreviousIcon className="size-6" />
          </button>
          <button
            type="button"
            onClick={onToggle}
            aria-label={playing ? "Pause" : "Play"}
            className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-zinc-900 text-zinc-50"
          >
            {loading ? (
              <LoaderIcon className="size-5 animate-spin" />
            ) : playing ? (
              <PauseIcon className="size-5" />
            ) : (
              <PlayIcon className="size-5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onNext("skip")}
            aria-label="Next track"
            className="flex size-11 cursor-pointer items-center justify-center rounded-full"
          >
            <NextIcon className="size-6" />
          </button>

          <div className="hidden flex-1 items-center gap-2 sm:flex">
            <span className="text-xs text-zinc-500 tabular-nums">
              {formatTime(Math.ceil(progress * duration))}
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={progress * 100}
              aria-label="Seek"
              onChange={(e) => {
                setSeeking(true)
                setProgress(parseFloat(e.target.value) / 100)
              }}
              onPointerDown={() => setSeeking(true)}
              onPointerUp={commitSeek}
              onPointerCancel={() => setSeeking(false)}
              onKeyUp={commitSeek}
              className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-zinc-200 [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-zinc-900"
            />
            <span className="text-xs text-zinc-500 tabular-nums">
              {formatTime(duration)}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close player"
            className="flex size-11 cursor-pointer items-center justify-center rounded-full"
          >
            <X />
          </button>
        </div>
      </>
    </div>
  )
}

function PlayIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M8 5v14l11-7z" />
    </svg>
  )
}

function PauseIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
    </svg>
  )
}

function PreviousIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
    </svg>
  )
}

function NextIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
    </svg>
  )
}

function LoaderIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  )
}
