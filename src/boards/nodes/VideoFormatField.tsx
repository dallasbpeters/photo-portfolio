import {
  type VideoFormatField as Field,
  videoFormatOptions,
} from "../../../config/nodes/videoFormat.js";
import type { SettingDef } from "../../../config/nodeTypes.js";
import { SettingField } from "./SettingField";

/**
 * The Video node's Format or Quality menu, offering only what the chosen
 * endpoint takes (config/nodes/videoFormat.ts), with "Model's choice" first.
 * Nothing at all for a model that takes neither, as Seconds does.
 */
export function VideoFormatField({
  field,
  model,
  onChange,
  readOnly,
  setting,
  stored,
}: {
  field: Field;
  model: string;
  onChange: (value: string) => void;
  readOnly: boolean;
  setting: SettingDef;
  stored: string | undefined;
}) {
  const values = videoFormatOptions(model, field);
  if (!values || setting.kind !== "select") {
    return null;
  }
  const options = ["auto", ...values];
  return (
    <SettingField
      onChange={onChange}
      readOnly={readOnly}
      setting={{ ...setting, options }}
      // A value this model doesn't take shows as its choice, as it sends.
      value={stored && options.includes(stored) ? stored : "auto"}
    />
  );
}
