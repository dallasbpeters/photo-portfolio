import { z } from "zod";
import { AudienceProps, COMPOSITION_IDS } from "./constants";

export const RenderRequest = z.object({
  id: z.enum(COMPOSITION_IDS),
  inputProps: AudienceProps,
});

export type RenderResponse =
  | {
      type: "error";
      message: string;
    }
  | {
      type: "done";
      url: string;
      size: number;
    };

export type SSEMessage =
  | { type: "phase"; phase: string; progress: number; subtitle?: string }
  | { type: "done"; url: string; size: number }
  | { type: "error"; message: string };
