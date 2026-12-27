import { useCallback, useMemo, useState } from "react";
import type { z } from "zod";
import type { CompositionProps } from "../../types/constants";
import type { SSEMessage } from "../../types/schema";

export type State =
  | {
      status: "init";
    }
  | {
      status: "invoking";
      phase: string;
      progress: number;
      subtitle: string | null;
    }
  | {
      status: "error";
      error: Error;
    }
  | {
      url: string;
      size: number;
      status: "done";
    };

export const useRendering = (
  id: string,
  inputProps: z.infer<typeof CompositionProps>
) => {
  const [state, setState] = useState<State>({
    status: "init",
  });

  const renderMedia = useCallback(async () => {
    setState({
      phase: "Starting...",
      progress: 0,
      status: "invoking",
      subtitle: null,
    });

    try {
      const response = await fetch("/api/render", {
        body: JSON.stringify({ id, inputProps }),
        headers: { "content-type": "application/json" },
        method: "POST",
      });

      if (!(response.ok && response.body)) {
        throw new Error("Failed to start render");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) {
            continue;
          }

          const json = line.slice(6);
          const message = JSON.parse(json) as SSEMessage;

          switch (message.type) {
            case "phase":
              setState((prev) => {
                if (prev.status !== "invoking") {
                  return prev;
                }
                return {
                  ...prev,
                  phase: message.phase,
                  progress: message.progress,
                  subtitle: message.subtitle ?? null,
                };
              });
              break;
            case "done":
              setState({
                size: message.size,
                status: "done",
                url: message.url,
              });
              break;
            case "error":
              setState({
                error: new Error(message.message),
                status: "error",
              });
              break;
            default:
              message satisfies never;
              break;
          }
        }
      }
    } catch (err) {
      setState({
        error: err as Error,
        status: "error",
      });
    }
  }, [id, inputProps]);

  const undo = useCallback(() => {
    setState({ status: "init" });
  }, []);

  return useMemo(
    () => ({
      renderMedia,
      state,
      undo,
    }),
    [renderMedia, state, undo]
  );
};
