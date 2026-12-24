import type { z } from "zod";
import type { CompositionId, CompositionProps } from "../../types/constants";
import { useRendering } from "../helpers/use-rendering";
import { AlignEnd } from "./AlignEnd";
import { Button } from "./Button";
import { InputContainer } from "./Container";
import { DownloadButton } from "./DownloadButton";
import { ErrorComp } from "./Error";
import { ProgressBar } from "./ProgressBar";
import { Spacing } from "./Spacing";

export const RenderControls: React.FC<{
  compositionId: CompositionId;
  inputProps: z.infer<typeof CompositionProps>;
}> = ({ compositionId, inputProps }) => {
  const { renderMedia, state, undo } = useRendering(compositionId, inputProps);

  return (
    <InputContainer>
      {state.status === "init" ||
      state.status === "invoking" ||
      state.status === "error" ? (
        <>
          <AlignEnd className="mt-4">
            <Button
              disabled={state.status === "invoking"}
              loading={state.status === "invoking"}
              onClick={renderMedia}
            >
              Render video
            </Button>
          </AlignEnd>
          {state.status === "invoking" ? (
            <>
              <Spacing />
              <div
                style={{
                  fontSize: 14,
                  lineHeight: 1.5,
                  marginBottom: 8,
                  minHeight: "2.5em",
                }}
              >
                <div style={{ color: "#666" }}>
                  {state.phase}
                  {state.progress < 1
                    ? ` ${Math.max(Math.round(state.progress * 100), 1)}%`
                    : null}
                </div>
                <div
                  style={{
                    color: "#999",
                    fontSize: 12,
                    visibility: state.subtitle ? "visible" : "hidden",
                  }}
                >
                  {state.subtitle ?? "\u00A0"}
                </div>
              </div>
              <ProgressBar progress={state.progress} />
            </>
          ) : null}
          {state.status === "error" ? (
            <ErrorComp message={state.error.message} />
          ) : null}
        </>
      ) : null}
      {state.status === "done" ? (
        <>
          <ProgressBar progress={1} />
          <Spacing />
          <AlignEnd>
            <DownloadButton state={state} undo={undo} />
          </AlignEnd>
        </>
      ) : null}
    </InputContainer>
  );
};
