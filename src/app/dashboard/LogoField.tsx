'use client';

import { useState, type ChangeEvent } from 'react';
import { uploadLogoAction } from './actions';
import { COVER_TYPES, coverPath, coverProblem, resizeCover } from '@/lib/covers';

/**
 * The Calendar's logo, in the Settings form. Uploaded the moment it is chosen,
 * like a Contributor's cover, so the preview is the stored image; the form
 * only carries its key, and nothing changes on the Calendar until it is saved.
 */
export function LogoField({ calendarId, initialKey }: { calendarId: string; initialKey: string }) {
  const [logo, setLogo] = useState({ key: initialKey, busy: false, error: '' });

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const problem = coverProblem(file);
    if (problem) return setLogo((current) => ({ ...current, error: problem.replace('as a cover', 'as a logo') }));

    setLogo((current) => ({ ...current, busy: true, error: '' }));
    try {
      const body = new FormData();
      body.set('id', calendarId);
      body.set('logo', await resizeCover(file), 'logo');
      const result = await uploadLogoAction(body);
      setLogo((current) =>
        'error' in result
          ? { ...current, busy: false, error: result.error }
          : { key: result.key, busy: false, error: '' },
      );
    } catch {
      setLogo((current) => ({
        ...current,
        busy: false,
        error: "That image couldn't be read. Try another one, or export it as PNG and upload that.",
      }));
    }
  }

  return (
    <>
      <span className="text-sm">
        Logo <span className="text-zinc-400">(optional)</span>
      </span>
      <input type="hidden" name="logo_key" value={logo.key} />
      <div className="-mt-2 flex items-center gap-3">
        {logo.key ? (
          // A Curator's upload, served from our own `/cover/` route.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverPath(logo.key)}
            alt="Calendar logo"
            className="h-12 max-w-40 rounded-md border border-zinc-900/10 bg-zinc-100 object-contain p-1"
          />
        ) : (
          <span className="flex h-12 w-20 items-center justify-center rounded-md border border-dashed border-zinc-300 text-xs text-zinc-400">
            none
          </span>
        )}
        <label className="cursor-pointer rounded-full border border-zinc-900/15 px-3 py-1.5 text-sm hover:bg-zinc-50">
          {logo.busy ? 'Uploading…' : logo.key ? 'Replace' : 'Upload'}
          <input
            type="file"
            accept={Object.keys(COVER_TYPES).join(',')}
            onChange={choose}
            disabled={logo.busy}
            className="sr-only"
          />
        </label>
        {logo.key && !logo.busy && (
          <button
            type="button"
            onClick={() => setLogo({ key: '', busy: false, error: '' })}
            className="text-sm text-zinc-500 hover:text-zinc-900"
          >
            Remove
          </button>
        )}
      </div>
      <p className={`-mt-2 text-xs ${logo.error ? 'text-red-600' : 'text-zinc-400'}`} role={logo.error ? 'alert' : undefined}>
        {logo.error || 'Shown in the calendar’s header in place of its name. A PNG with a transparent background works best. Save changes to apply.'}
      </p>
    </>
  );
}
