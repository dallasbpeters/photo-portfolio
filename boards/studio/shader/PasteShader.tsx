import { ClipboardPaste } from "lucide-react";
import { useState } from "react";
import type { ShaderConfig } from "../../shaders/shaderConfig";
import { importShader } from "../../shaders/shaderImport";

/**
 * A shader stack pasted in (shaderImport.ts): the React code or JSON
 * shaders.com copies, or a stack copied here. It replaces the stack being
 * built, and can be changed with the controls like any other.
 */
export function PasteShader({
  onLoad,
}: {
  onLoad: (config: ShaderConfig) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const use = () => {
    const result = importShader(text);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onLoad(result.config);
    setText("");
    setError(null);
    setOpen(false);
  };
  if (!open) {
    return (
      <button
        className="studio__button"
        onClick={() => setOpen(true)}
        title="Paste the code or JSON of a shader from shaders.com"
        type="button"
      >
        <ClipboardPaste size={14} /> Paste a shader
      </button>
    );
  }
  return (
    <div className="paste-shader">
      <label className="shader-tool__heading" htmlFor="paste-shader-text">
        Paste a shader
      </label>
      <textarea
        className="paste-shader__text"
        id="paste-shader-text"
        onChange={(e) => {
          setText(e.target.value);
          setError(null);
        }}
        placeholder={
          "From shaders.com: the React code (<Shader>…</Shader>) or its JSON"
        }
        rows={6}
        spellCheck={false}
        value={text}
      />
      {error ? (
        <p className="paste-shader__error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="paste-shader__actions">
        <button
          className="studio__button"
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
          type="button"
        >
          Cancel
        </button>
        <button
          className="studio__button studio__button--primary"
          disabled={!text.trim()}
          onClick={use}
          type="button"
        >
          Use this shader
        </button>
      </div>
    </div>
  );
}
