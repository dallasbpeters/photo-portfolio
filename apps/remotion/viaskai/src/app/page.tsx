"use client";

import { Player } from "@remotion/player";
import type { NextPage } from "next";
import { useState } from "react";
import {
  COMPOSITION_IDS,
  type CompositionId,
  defaultMyCompProps,
} from "../../types/constants";
import { RenderControls } from "../components/RenderControls";
import { RemotionAuthGate } from "../components/RemotionAuthGate";
import { TextEditor } from "../components/TextEditor";
import { Tips } from "../components/Tips";
import { APPROACH_TOTAL, Approach } from "../remotion/MyComp/film/src/Approach";
import { FILM_TOTAL, Film } from "../remotion/MyComp/film/src/Film";
import { LANDING_TOTAL, Landing } from "../remotion/MyComp/film/src/Landing";
import { Reel, TOTAL } from "../remotion/MyComp/film/src/Reel";

const COMPOSITIONS = {
  Approach9x16: {
    component: Approach,
    durationInFrames: APPROACH_TOTAL,
    height: 1920,
    width: 1080,
  },
  Approach16x9: {
    component: Approach,
    durationInFrames: APPROACH_TOTAL,
    height: 1080,
    width: 1920,
  },
  Film9x16: {
    component: Film,
    durationInFrames: FILM_TOTAL,
    height: 1920,
    width: 1080,
  },
  Film16x9: {
    component: Film,
    durationInFrames: FILM_TOTAL,
    height: 1080,
    width: 1920,
  },
  Landing9x16: {
    component: Landing,
    durationInFrames: LANDING_TOTAL,
    height: 1920,
    width: 1080,
  },
  Landing16x9: {
    component: Landing,
    durationInFrames: LANDING_TOTAL,
    height: 1080,
    width: 1920,
  },
  Reel9x16: {
    component: Reel,
    durationInFrames: TOTAL,
    height: 1920,
    width: 1080,
  },
  Reel16x9: {
    component: Reel,
    durationInFrames: TOTAL,
    height: 1080,
    width: 1920,
  },
} satisfies Record<
  CompositionId,
  {
    component: typeof Film;
    durationInFrames: number;
    height: number;
    width: number;
  }
>;

const Home: NextPage = () => {
  const [compositionId, setCompositionId] = useState<CompositionId>("Film16x9");
  const [inputProps, setInputProps] = useState(defaultMyCompProps);
  const composition = COMPOSITIONS[compositionId];

  return (
    <RemotionAuthGate>
      <div>
        <div className="m-auto mt-16 mb-5 flex flex-col gap-10 px-4">
          <label className="flex max-w-sm flex-col gap-2 font-medium text-foreground text-sm">
            Composition
            <select
              className="rounded-geist border border-unfocused-border-color bg-background px-3 py-2 text-foreground"
              onChange={(event) =>
                setCompositionId(event.currentTarget.value as CompositionId)
              }
              value={compositionId}
            >
              {COMPOSITION_IDS.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </label>
          <TextEditor
            value={inputProps.text}
            onChange={(text) =>
              setInputProps((current) => ({ ...current, text }))
            }
          />
          <div className="overflow-hidden rounded-geist">
            <Player
              autoPlay
              component={composition.component}
              compositionHeight={composition.height}
              compositionWidth={composition.width}
              controls
              durationInFrames={composition.durationInFrames}
              fps={30}
              initiallyMuted
              inputProps={inputProps}
              key={compositionId}
              loop
              style={{
                width: "100%",
              }}
            />
          </div>
          <section className="flex flex-col gap-4">
            <RenderControls
              compositionId={compositionId}
              inputProps={inputProps}
            />
          </section>
          <Tips />
        </div>
      </div>
    </RemotionAuthGate>
  );
};

export default Home;
