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

const TRACKS_API = "/api/remotion/tracks";
const OWN = "own:";

const addTrack = async (file: File): Promise<OwnTrack> => {
  const { url } = await upload(
    `${OWN_TRACKS_FOLDER}${crypto.randomUUID()}/${file.name}`,
    file,
    {
      access: "public",
      contentType: file.type || "audio/mpeg",
      handleUploadUrl: TRACKS_API,
      multipart: true,
    }
  );
  return { name: file.name, url };
};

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
    fetch(TRACKS_API, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Could not load your tracks");
        }
        return (await response.json()) as { tracks: OwnTrack[] };
      })
      .then((body) => {
        if (live) {
          setTracks(body.tracks);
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
    onChange({ file: "", track: choice as TrackName });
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
        const track = await addTrack(file);
        setTracks((current) => [track, ...current]);
        onChange({ ...value, file: track.url });
      }
      setStatus("");
    } catch (error) {
      setStatus(`That track wasn’t added. ${(error as Error).message}`);
    } finally {
      input.value = "";
      setAdding(false);
    }
  };

  return (
    <div className="flex max-w-sm flex-col gap-3 text-foreground text-sm">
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
            <optgroup label="Your tracks">
              {tracks.map(({ name, url }) => (
                <option key={url} value={`${OWN}${url}`}>
                  {name}
                </option>
              ))}
            </optgroup>
          ) : null}
        </select>
      </label>
      <label className="flex flex-col gap-2 font-medium">
        Add tracks from your computer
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
