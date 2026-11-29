'use client';

import { motion, AnimatePresence } from 'motion/react';
import { Contributor } from './types';
import { SpinningDisk } from './SpinningDisk';
import { instagramUrl } from '@/lib/instagram';

interface AboutSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  /** Null on a Self-filled Calendar: no Contributors section at all. */
  contributors: Contributor[] | null;
  /** How many Days this Calendar has. */
  dayCount: number;
}

export function AboutSidebar({
  isOpen,
  onClose,
  contributors,
  dayCount,
}: AboutSidebarProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md bg-white p-6 shadow-xl overflow-y-auto flex flex-col"
          >
            <button
              onClick={onClose}
              className="absolute cursor-pointer top-4 right-4 p-2 text-zinc-500 hover:text-zinc-900"
            >
              <CloseIcon className="h-6 w-6" />
            </button>

            <h2 className="text-2xl font-bold mb-4">Bem vinda, bem vindo!</h2>

            <p className="text-zinc-600 mb-6">
              Welcome to the <em>Advent Delights</em> musical calendar. Discover
              every day one track to sooth your mind and one to make you move
              your body. In the spirit of giving and receiving, we hope that all
              our friends may delight their following {dayCount} days with the
              power of music.
              <br />
              Yes, we know, other advent calendars only have 24 days. This is
              why this one is better!
            </p>

            {contributors && (
              <>
                <h3 className="text-lg font-semibold mb-3">Contributors</h3>

                <p className="text-zinc-600 leading-relaxed">
                  A huge thanks to our old and new friends for their contributions,
                  and for sharing their passion for music with us. <br />
                  {contributors.map((contributor, index) => (
                    <span key={contributor.name}>
                      {index > 0 && ', '}
                      {contributor.link || contributor.instagram ? (
                        <a
                          href={contributor.link || instagramUrl(contributor.instagram)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-teal-600 hover:text-teal-700 hover:underline"
                        >
                          {contributor.name}
                        </a>
                      ) : (
                        <span>{contributor.name}</span>
                      )}
                    </span>
                  ))}{' '}
                  and more to be revealed soon!
                </p>
              </>
            )}

            <div className="grow"></div>

            <div className="mb-4 px-8">
              <SpinningDisk src="/angel-disk.webp" alt="Angel disk" />
            </div>

            <p className="mt-4">
              Made in 2025, with <span className="text-red-500">🩶</span> by
              <a
                href="https://https://alinema-vanboetzelaer.framer.website"
                target="_blank"
                rel="noopener noreferrer"
                className="text-teal-600 hover:text-teal-700 hover:underline"
              >
                {' '}
                Aline
              </a>{' '}
              &{' '}
              <a
                href="https://walidvb.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-teal-600 hover:text-teal-700 hover:underline"
              >
                {' '}
                Walid
              </a>
            </p>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
