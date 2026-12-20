import type { SettingDef } from "../../../config/nodeTypes.js";
import { VideoDurationField } from "./VideoDurationField";
import { VideoFormatField } from "./VideoFormatField";

/** The Video node's menus that follow the chosen endpoint. */
const MENUS = new Set(["aspect", "duration", "resolution"]);

export const isVideoMenu = (key: string): boolean => MENUS.has(key);

/** Seconds, Format or Quality, each offering what the model takes. */
export function VideoSettingField({
  model,
  onChange,
  readOnly,
  setting,
  stored,
}: {
  model: string;
  onChange: (value: string) => void;
  readOnly: boolean;
  setting: SettingDef;
  stored: string | undefined;
}) {
  if (setting.key === "duration") {
    return (
      <VideoDurationField
        label={setting.label}
        model={model}
        onChange={onChange}
        readOnly={readOnly}
        stored={stored}
      />
    );
  }
  return (
    <VideoFormatField
      field={setting.key === "aspect" ? "aspect_ratio" : "resolution"}
      model={model}
      onChange={onChange}
      readOnly={readOnly}
      setting={setting}
      stored={stored}
    />
  );
}
