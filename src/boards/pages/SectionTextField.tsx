// The review editor's field rules first: the builder's refine them.
import "../../components/admin/ReviewConceptsEditor.css";
import "./PageFields.css";

export function SectionTextField({
  value,
  save,
}: {
  value: string;
  save: (v: string) => void;
}) {
  return (
    <label className="page-builder__field">
      Section text
      <textarea
        aria-label="Section text"
        defaultValue={value}
        key={value}
        onBlur={(e) => {
          if (e.target.value !== value) {
            save(e.target.value);
          }
        }}
        rows={6}
      />
    </label>
  );
}
