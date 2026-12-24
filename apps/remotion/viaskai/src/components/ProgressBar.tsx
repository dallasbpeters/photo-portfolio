import type React from "react";
import { useMemo } from "react";

export const ProgressBar: React.FC<{
  progress: number;
}> = ({ progress }) => {
  const fill: React.CSSProperties = useMemo(
    () => ({
      width: `${progress * 100}%`,
    }),
    [progress]
  );

  return (
    <div>
      <div className="mt-2.5 mb-6 h-2.5 w-full appearance-none overflow-hidden rounded-md bg-unfocused-border-color">
        <div className="h-2.5 bg-foreground" style={fill} />
      </div>
    </div>
  );
};
