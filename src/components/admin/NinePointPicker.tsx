import "./ReviewConceptsEditor.css";

/**
 * Nine dots, one for each place something can sit in a box: top left to
 * bottom right. The same grid the layout's Alignment uses
 * (FlexAlignmentPicker), here for a single place such as where a picture
 * sits in its frame.
 */
export function NinePointPicker<T extends string>({
  label,
  onChange,
  points,
  value,
}: {
  label: string;
  onChange: (value: T) => void;
  /** The nine values, row by row from the top left. */
  points: readonly T[];
  value: T;
}) {
  return (
    <fieldset className="concept-alignment">
      <legend>{label}</legend>
      <div className="concept-alignment__grid">
        {points.map((point) => (
          <button
            aria-label={`${label}: ${point}`}
            aria-pressed={point === value}
            key={point}
            onClick={() => onChange(point)}
            title={point}
            type="button"
          />
        ))}
      </div>
    </fieldset>
  );
}
