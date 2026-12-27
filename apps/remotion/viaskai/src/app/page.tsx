"use client";

import { Player } from "@remotion/player";
import type { NextPage } from "next";
import { useEffect, useState } from "react";
import {
  COMPOSITION_IDS,
  type CompositionId,
  defaultMyCompProps,
} from "../../types/constants";
import { AudioPicker } from "../components/AudioPicker";
import { RenderControls } from "../components/RenderControls";
import { RemotionAuthGate } from "../components/RemotionAuthGate";
import { TextEditor } from "../components/TextEditor";
import { Tips } from "../components/Tips";
import { APPROACH_TOTAL, Approach } from "../remotion/MyComp/film/src/Approach";
import {
  AUDIENCE_TOTAL,
  AUDIENCE_VIDEOS,
} from "../remotion/MyComp/film/src/Audience";
import { FILM_TOTAL, Film } from "../remotion/MyComp/film/src/Film";
import { LANDING_TOTAL, Landing } from "../remotion/MyComp/film/src/Landing";
import { MainFilm } from "../remotion/MyComp/film/src/MainFilm";
import { MAIN_FILM_TOTAL } from "../remotion/MyComp/film/src/mainFilmTiming";
import { Reel, TOTAL } from "../remotion/MyComp/film/src/Reel";

const WIDE = { height: 1080, width: 1920 };
const TALL = { height: 1920, width: 1080 };

const audience = (
  name: keyof typeof AUDIENCE_VIDEOS,
  size: { height: number; width: number }
) => ({
  component: AUDIENCE_VIDEOS[name],
  durationInFrames: AUDIENCE_TOTAL,
  ...size,
});

const COMPOSITIONS = {
  AcademicResearchers9x16: audience("AcademicResearchers", TALL),
  AcademicResearchers16x9: audience("AcademicResearchers", WIDE),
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
  Biostatisticians9x16: audience("Biostatisticians", TALL),
  Biostatisticians16x9: audience("Biostatisticians", WIDE),
  ClinicalSponsors9x16: audience("ClinicalSponsors", TALL),
  ClinicalSponsors16x9: audience("ClinicalSponsors", WIDE),
  CommunicationsAgencies9x16: audience("CommunicationsAgencies", TALL),
  CommunicationsAgencies16x9: audience("CommunicationsAgencies", WIDE),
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
  MainFilm9x16: {
    component: MainFilm,
    durationInFrames: MAIN_FILM_TOTAL,
    height: 1920,
    width: 1080,
  },
  MainFilm16x9: {
    component: MainFilm,
    durationInFrames: MAIN_FILM_TOTAL,
    height: 1080,
    width: 1920,
  },
  MedicalWriting9x16: audience("MedicalWriting", TALL),
  MedicalWriting16x9: audience("MedicalWriting", WIDE),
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
  RegulatoryTeams9x16: audience("RegulatoryTeams", TALL),
  RegulatoryTeams16x9: audience("RegulatoryTeams", WIDE),
} satisfies Record<
  CompositionId,
  {
    component: typeof Film | typeof MainFilm;
    durationInFrames: number;
    height: number;
    width: number;
  }
>;

const Home: NextPage = () => {
  const [compositionId, setCompositionId] = useState<CompositionId>("Film16x9");
  const [inputProps, setInputProps] = useState(defaultMyCompProps);
  const [logoOptions, setLogoOptions] = useState<
    { chosen: boolean; id: string; label: string; svg: string }[]
  >([]);
  const composition = COMPOSITIONS[compositionId];

  useEffect(() => {
    let live = true;
    fetch("/api/remotion/logos", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return [];
        return (
          (await response.json()) as {
            options: { chosen: boolean; id: string; label: string; svg: string }[];
          }
        ).options;
      })
      .then((options) => {
        if (!live) return;
        setLogoOptions(options);
        // Start on the brand's chosen logo, not the copy baked at build.
        const chosen = options.find((option) => option.chosen) ?? options[0];
        if (chosen) {
          setInputProps((current) =>
            current.logo.svg
              ? current
              : { ...current, logo: { id: chosen.id, svg: chosen.svg } }
          );
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const chooseLogo = (id: string) => {
    const selected = logoOptions.find((option) => option.id === id);
    setInputProps((current) => ({
      ...current,
      logo: selected ? { id: selected.id, svg: selected.svg } : defaultMyCompProps.logo,
    }));
  };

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
          <label className="flex max-w-sm flex-col gap-2 font-medium text-foreground text-sm">
            Logo artwork
            <select
              className="rounded-geist border border-unfocused-border-color bg-background px-3 py-2 text-foreground"
              onChange={(event) => chooseLogo(event.currentTarget.value)}
              value={inputProps.logo.id}
            >
              <option value="default">Build default</option>
              {logoOptions.map((logo) => (
                <option key={logo.id} value={logo.id}>
                  {logo.label}
                </option>
              ))}
            </select>
          </label>
          <AudioPicker
            onChange={(audio) =>
              setInputProps((current) => ({ ...current, audio }))
            }
            value={inputProps.audio}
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
