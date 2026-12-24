export type Ground = "blue" | "flat" | "dim" | "cream" | "mint";
export interface Line {
  accent?: string[];
  center?: boolean;
  id: string;
  logo?: boolean;
  roles?: boolean;
  say: string;
  size?: number;
  sub?: string;
  text?: string;
}
export interface Part {
  ground: Ground;
  id: string;
  label?: string;
  lines: Line[];
}
export interface Timing {
  lines: Record<
    string,
    { a: number; z: number; voiceAt: number; speech: number }
  >;
  logoAt: number;
  parts: Record<string, { a: number; z: number }>;
  roles: number[];
  total: number;
}
export const SPOKEN_NAME: string;
export const PARTS: Part[];
export const LINES: Line[];
export const FPS: number;
export const LOGO_IN: number;
export const guess: (say: string) => number;
export function timing(voice?: Record<string, number>, beat?: number): Timing;
export const place: (vertical: boolean) => {
  x: number;
  top: number;
  width: number;
  cx: number;
  cy: number;
  size: number;
  role: number;
  roleStep: number;
};
export const MUSIC: {
  sound: string[];
  avoid: string[];
  parts: Record<string, { name: string; feel: string[] }>;
};
export const musicLevel: (
  t: number,
  clock: Timing,
  voice?: Record<string, number>
) => number;
export const SOUNDS: Record<
  string,
  { say: string; seconds: number; peak: number; sync: "start" | "loudest" }
>;
export const cues: (clock: Timing) => { sound: string; t: number }[];
export const CLIP: {
  file: string;
  beat: number;
  from: number;
  to: number;
  lastHit: number;
  endBefore: number;
};
