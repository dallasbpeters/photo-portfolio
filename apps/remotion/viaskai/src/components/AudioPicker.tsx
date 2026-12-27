"use client";

import { upload } from "@vercel/blob/client";
import { type ChangeEvent, useEffect, useState } from "react";
import {
  type AudioChoice,
  OWN_TRACKS_FOLDER,
  type OwnTrack,
  TRACK_NAMES,
  type TrackName,
} from "../../types/tracks";
import { SoundList } from "./SoundList";

const TRACKS_API = "/api/remotion/tracks";
const OWN = "own:";

const loadTracks = async (): Promise<OwnTrack[]> => {
  const response = await fetch(TRACKS_API, { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Could not load your tracks");
  }
  return ((await response.json()) as { tracks: OwnTrack[] }).tracks;
};

/** Stores a file in the app's file storage. */
const addTrack = (file: File) =>
  upload(
    `${OWN_TRACKS_FOLDER}${crypto.randomUUID()}/${file.name}`,
    file,
    {
      access: "private",
      contentType: file.type || "audio/mpeg",
      handleUploadUrl: TRACKS_API,
      multipart: true,
    }
  );

export function AudioPicker({
  onChange,
  value,
}: {
  onChange: (value: AudioChoice) => void;
  value: AudioChoice;
}) {
  const [tracks, setTracks] = useState<OwnTrack[]>([]);
  const [status, setStatus] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let live = true;
    loadTracks()
      .then((loaded) => {
        if (live) {
          setTracks(loaded);
        }
      })
      .catch((error: Error) => {
        if (live) {
          setStatus(error.message);
        }
      });
    return () => {
      live = false;
    };
  }, []);

  const choose = (choice: string) => {
    if (choice.startsWith(OWN)) {
      onChange({ ...value, file: choice.slice(OWN.length) });
      return;
    }
    onChange({ ...value, file: "", track: choice as TrackName });
  };

  const add = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const files = [...(input.files ?? [])];
    if (files.length === 0) {
      return;
    }
    setAdding(true);
    try {
      for (const file of files) {
        setStatus(`Adding ${file.name}…`);
        await addTrack(file);
      }
      // Links are made anew with each load, so the picked ones stay listed.
      const loaded = await loadTracks();
      setTracks((current) => [
        ...loaded.filter(
          ({ pathname }) => !current.some((track) => track.pathname === pathname)
        ),
        ...current,
      ]);
      setStatus("Added. Pick it as the track, or as a sound.");
    } catch (error) {
      setStatus(`That file wasn’t added. ${(error as Error).message}`);
    } finally {
      input.value = "";
      setAdding(false);
    }
  };

  return (
    <div className="flex max-w-xl flex-col gap-5 text-foreground text-sm">
      <label className="flex flex-col gap-2 font-medium">
        Audio track
        <select
          className="rounded-geist border border-unfocused-border-color bg-background px-3 py-2 text-foreground"
          onChange={(event) => choose(event.currentTarget.value)}
          value={value.file ? `${OWN}${value.file}` : value.track}
        >
          <optgroup label="In the project">
            {TRACK_NAMES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </optgroup>
          {tracks.length > 0 ? (
            <optgroup label="Your files">
              {tracks.map(({ name, pathname, url }) => (
                <option key={pathname} value={`${OWN}${url}`}>
                  {name}
                </option>
              ))}
            </optgroup>
          ) : null}
        </select>
      </label>
      {value.file || value.track !== "Video default" ? (
        <label className="flex flex-col gap-2 font-medium">
          Track volume
          <input
            className="w-56"
            max={1}
            min={0}
            onChange={({ currentTarget }) =>
              onChange({ ...value, volume: Number(currentTarget.value) })
            }
            step={0.05}
            type="range"
            value={value.volume}
          />
        </label>
      ) : null}
      <SoundList
        onChange={(sounds) => onChange({ ...value, sounds })}
        sounds={value.sounds}
        tracks={tracks}
      />
      <label className="flex flex-col gap-2 font-medium">
        Add tracks or sounds from your computer
        <input
          accept="audio/*"
          className="font-normal"
          disabled={adding}
          multiple
          onChange={add}
          type="file"
        />
      </label>
      <p className="min-h-5 text-muted-foreground" role="status">
        {status}
      </p>
    </div>
  );
}
