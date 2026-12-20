import {
  type CmsValue,
  linkTextKey,
  linkTitleKey,
} from "../../../../config/cmsModel.js";

/**
 * A link field's words and title, under its address: what a button that
 * takes this link says, and the note shown when the pointer rests on it.
 */
export function CmsLinkWords({
  fieldId,
  fieldName,
  onChange,
  values,
}: {
  fieldId: string;
  fieldName: string;
  onChange: (key: string, value: string) => void;
  values: Record<string, CmsValue>;
}) {
  const parts = [
    { hint: "Like: Sign up", key: linkTextKey(fieldId), label: "Text" },
    {
      hint: "Shown when the pointer rests on it",
      key: linkTitleKey(fieldId),
      label: "Title",
    },
  ];
  return (
    <div className="cms-item__link-words">
      {parts.map((part) => {
        const value = values[part.key];
        return (
          <label className="cms-item__link-word" key={part.key}>
            <span>{part.label}</span>
            <input
              aria-label={`${fieldName} · ${part.label.toLowerCase()}`}
              className="cms-item__input"
              onChange={(e) => onChange(part.key, e.target.value)}
              placeholder={part.hint}
              type="text"
              value={typeof value === "string" ? value : ""}
            />
          </label>
        );
      })}
    </div>
  );
}
