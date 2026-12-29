"use client";

import type { OwnTrack, Sound } from "../../types/tracks";

const FIELD =
  "rounded-geist border border-unfocused-border-color bg-background px-3 py-2 text-foreground";

/** Sounds on top of the music, each at its own second. */
export function SoundList({
  onChange,
  sounds,
  tracks,
}: {
  onChange: (sounds: Sound[]) => void;
  sounds: Sound[];
  tracks: OwnTrack[];
}) {
  const change = (index: number, next: Partial<Sound>) =>
    onChange(
      sounds.map((sound, i) => (i === index ? { ...sound, ...next } : sound))
    );
  const nameOf = (file: string) =>
    tracks.find(({ url }) => url === file)?.name ?? file.split("/").at(-1);

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-medium">Sounds</legend>
      {sounds.map((sound, index) => (
        <div
          className="flex flex-wrap items-end gap-3"
          key={`${index.toString()}-${sound.file}`}
        >
          <span className="min-w-40 flex-1 truncate py-2">
            {nameOf(sound.file)}
          </span>
          <label className="flex flex-col gap-1">
            Starts at (seconds)
            <input
              className={`${FIELD} w-28`}
              min={0}
              onChange={({ currentTarget }) =>
                change(index, { at: Math.max(0, Number(currentTarget.value)) })
              }
              step={0.1}
              type="number"
              value={sound.at}
            />
          </label>
          <label className="flex flex-col gap-1">
            Volume
            <input
              className="h-10 w-28"
              max={1}
              min={0}
              onChange={({ currentTarget }) =>
                change(index, { volume: Number(currentTarget.value) })
              }
              step={0.05}
              type="range"
              value={sound.volume}
            />
          </label>
          <button
            className={FIELD}
            onClick={() => onChange(sounds.filter((_, i) => i !== index))}
            type="button"
          >
            Remove
          </button>
        </div>
      ))}
      <select
        aria-label="Add a sound"
        className={FIELD}
        disabled={tracks.length === 0}
        onChange={({ currentTarget }) =>
          onChange([...sounds, { at: 0, file: currentTarget.value, volume: 1 }])
        }
        value=""
      >
        <option disabled value="">
          {tracks.length > 0 ? "Add a sound" : "Add a file below first"}
        </option>
        {tracks.map(({ name, pathname, url }) => (
          <option key={pathname} value={url}>
            {name}
          </option>
        ))}
      </select>
    </fieldset>
  );
}
