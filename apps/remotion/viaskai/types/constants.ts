import { z } from "zod";
import { DEFAULT_STUDIO_TEXT, StudioTextSchema } from "./copy";
import { AudioSchema, DEFAULT_AUDIO } from "./tracks";

export const COMPOSITION_IDS = [
  "MainFilm16x9",
  "MainFilm9x16",
  "Film16x9",
  "Film9x16",
  "Landing16x9",
  "Landing9x16",
  "Approach16x9",
  "Approach9x16",
  "Reel16x9",
  "Reel9x16",
  "MedicalWriting16x9",
  "MedicalWriting9x16",
  "CommunicationsAgencies16x9",
  "CommunicationsAgencies9x16",
  "AcademicResearchers16x9",
  "AcademicResearchers9x16",
  "Biostatisticians16x9",
  "Biostatisticians9x16",
  "ClinicalSponsors16x9",
  "ClinicalSponsors9x16",
  "RegulatoryTeams16x9",
  "RegulatoryTeams9x16",
] as const;

export type CompositionId = (typeof COMPOSITION_IDS)[number];

export const COMP_NAME: CompositionId = "Film16x9";

export const StudioLogoSchema = z.object({
  id: z.string().default("default"),
  svg: z.string().default(""),
});

export const CompositionProps = z.object({
  audio: AudioSchema.default(DEFAULT_AUDIO),
  logo: StudioLogoSchema.default({ id: "default", svg: "" }),
  text: StudioTextSchema,
});

export const defaultMyCompProps: z.infer<typeof CompositionProps> = {
  audio: DEFAULT_AUDIO,
  logo: { id: "default", svg: "" },
  text: DEFAULT_STUDIO_TEXT,
};

/** The main film's words follow its voice, so only its sound can change. */
export const MainFilmProps = CompositionProps.pick({ audio: true });

export const DURATION_IN_FRAMES = 1840;
export const VIDEO_WIDTH = 1280;
export const VIDEO_HEIGHT = 720;
export const VIDEO_FPS = 30;
