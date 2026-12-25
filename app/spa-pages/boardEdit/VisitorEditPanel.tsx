import { useId, useState } from "react";
import { toast } from "sonner";
import { VisitorAgent } from "../../../boards/agent/VisitorAgent";
import { ColorWell } from "../../../boards/ColorWell";
import type { BrandComponent } from "../../../boards/components/model";
import { RichTextField } from "../../../boards/richText/RichTextField";
import { boardHistoryApi, boardPass } from "../../../services/boardHistory";
import type { BoardItem } from "../../../types";
import { fieldKey, visitorFields } from "./visitorFields";
import "./VisitorEditPanel.css";

/**
 * Changing a published board's words, for someone holding its edit
 * password: each frame's exposed fields, each in a text editor, saved
 * together under the name they give. Every save goes in the board's history,
 * where the owner can see it and put the board back.
 */

const AUTHOR_KEY = "board-edit-author";

const saveLabel = (saving: boolean, count: number): string => {
  if (saving) {
    return "Saving…";
  }
  if (count === 0) {
    return "No changes yet";
  }
  return count === 1 ? "Save 1 change" : `Save ${count} changes`;
};

/**
 * The colors a visitor picks from: the board's named colors first, then
 * the colors its fields already use (the brand's, as the owner set them),
 * each once.
 */
export const swatchesFor = (
  colors: { name: string; value: string }[],
  groups: ReturnType<typeof visitorFields>
): { color: string; title: string }[] => {
  const seen = new Set<string>();
  const out: { color: string; title: string }[] = [];
  const add = (color: string, title: string) => {
    const key = color.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ color, title });
    }
  };
  for (const c of colors) {
    add(c.value, c.name);
  }
  for (const f of groups.flatMap((g) => g.fields)) {
    if (f.type === "color" && f.value.startsWith("#")) {
      add(f.value, `${f.component} · ${f.label}`);
    }
  }
  return out;
};

const storedAuthor = (): string => {
  try {
    return localStorage.getItem(AUTHOR_KEY) ?? "";
  } catch {
    return "";
  }
};

function Unlock({
  board,
  onUnlocked,
}: {
  board: string;
  onUnlocked: () => void;
}) {
  const id = useId();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="visitor-edit__unlock"
      onSubmit={(e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        boardHistoryApi
          .unlock(board, password)
          .then(onUnlocked)
          .catch((err: unknown) =>
            setError(err instanceof Error ? err.message : "That didn't work")
          )
          .finally(() => setBusy(false));
      }}
    >
      <label className="visitor-edit__label" htmlFor={id}>
        Edit password
      </label>
      <input
        autoComplete="off"
        className="visitor-edit__input"
        id={id}
        onChange={(e) => setPassword(e.target.value)}
        type="password"
        value={password}
      />
      {error ? (
        <p className="visitor-edit__error" role="alert">
          {error}
        </p>
      ) : null}
      <button
        className="visitor-edit__button"
        disabled={busy || password.length === 0}
        type="submit"
      >
        {busy ? "Checking…" : "Unlock"}
      </button>
    </form>
  );
}

export function VisitorEditPanel({
  board,
  colors = [],
  components,
  items,
  onClose,
  onSaved,
  openToAll = false,
}: {
  /** The board's published slug. */
  board: string;
  /** The board's named colors, offered in every color picker here. */
  colors?: { name: string; value: string }[];
  /** Open to anyone with the link: no password asked. */
  openToAll?: boolean;
  components: BrandComponent[];
  items: BoardItem[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const nameId = useId();
  const [unlocked, setUnlocked] = useState(
    () => openToAll || Boolean(boardPass(board))
  );
  const [author, setAuthor] = useState(storedAuthor);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const groups = visitorFields(items, components);
  const swatches = swatchesFor(colors, groups);
  const changes = groups
    .flatMap((g) => g.fields)
    .filter((f) => {
      const draft = drafts[fieldKey(f)];
      return draft !== undefined && draft !== f.value;
    })
    .map((f) => ({
      itemId: f.itemId,
      propId: f.propId,
      value: drafts[fieldKey(f)] ?? f.value,
    }));

  const save = async () => {
    setSaving(true);
    try {
      localStorage.setItem(AUTHOR_KEY, author.trim());
    } catch {
      // The name is asked for again next visit.
    }
    try {
      const { applied } = await boardHistoryApi.save(
        board,
        author.trim(),
        changes
      );
      setDrafts({});
      await onSaved();
      toast.success(
        applied === 1 ? "1 change saved" : `${applied} changes saved`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Couldn't save";
      if (message.includes("password")) {
        boardHistoryApi.forgetPass(board);
        setUnlocked(false);
      }
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <aside aria-label="Edit this board" className="visitor-edit">
      <header className="visitor-edit__head">
        <strong>Edit this board</strong>
        <button
          aria-label="Close"
          className="visitor-edit__close"
          onClick={onClose}
          type="button"
        >
          ×
        </button>
      </header>
      {unlocked ? (
        <>
          <div className="visitor-edit__body">
            <label className="visitor-edit__label" htmlFor={nameId}>
              Your name
            </label>
            <input
              className="visitor-edit__input"
              id={nameId}
              maxLength={60}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Shown in the board's history"
              value={author}
            />
            {groups.length === 0 ? (
              <p className="visitor-edit__hint">
                Nothing on this board is open for edits yet.
              </p>
            ) : null}
            {groups.map((g) => (
              <section className="visitor-edit__group" key={g.id}>
                <h3 className="visitor-edit__frame">{g.name}</h3>
                {g.fields.map((f) => (
                  <div className="visitor-edit__field" key={fieldKey(f)}>
                    <span className="visitor-edit__label">
                      {f.label}
                      <small> · {f.component}</small>
                    </span>
                    {f.type === "color" ? (
                      <ColorWell
                        label={`${f.label} in ${g.name}`}
                        noVars
                        onChange={(next) =>
                          setDrafts((d) => ({ ...d, [fieldKey(f)]: next }))
                        }
                        swatches={swatches}
                        value={drafts[fieldKey(f)] ?? f.value}
                      />
                    ) : (
                      <RichTextField
                        className="visitor-edit__text"
                        label={`${f.label} in ${g.name}`}
                        onChange={(next) =>
                          setDrafts((d) => ({ ...d, [fieldKey(f)]: next }))
                        }
                        value={f.value}
                      />
                    )}
                  </div>
                ))}
              </section>
            ))}
            {groups.length > 0 ? (
              <VisitorAgent
                author={author.trim()}
                board={board}
                components={components}
                items={items}
                onSaved={onSaved}
              />
            ) : null}
          </div>
          <footer className="visitor-edit__foot">
            <button
              className="visitor-edit__button"
              disabled={saving || changes.length === 0 || !author.trim()}
              onClick={() => void save()}
              title={author.trim() ? undefined : "Add your name first"}
              type="button"
            >
              {saveLabel(saving, changes.length)}
            </button>
          </footer>
        </>
      ) : (
        <Unlock board={board} onUnlocked={() => setUnlocked(true)} />
      )}
    </aside>
  );
}
