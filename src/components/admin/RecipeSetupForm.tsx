import { type ChangeEvent, useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import {
  CLIENT_TOKEN,
  type FieldMode,
  type FieldSetting,
  MAX_BASE_WORDS,
  MAX_FIELD_LABEL,
  MAX_MONTHLY_LIMIT,
  type RecipeSetup,
} from "../../../config/clientRecipes";
import { recipeSetupApi } from "../../services/clientRecipesApi";
import { portfolioService } from "../../services/portfolioService";
import { optimizedImageSrc } from "../OptimizedImage";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { OptionSelect } from "../ui/option-select";
import { AdminListNote } from "./AdminList";
import { RecipeClientList } from "./RecipeClientList";
import "../../styles/adminChrome.css";
import "./RecipeSetupForm.css";

const MODES: { label: string; value: FieldMode }[] = [
  { label: "The client fills this in", value: "client" },
  { label: "Always the same", value: "fixed" },
];

/** One recipe's client setup: its fields, its monthly limit and its clients. */
export function RecipeSetupForm({ recipeId }: { recipeId: string }) {
  const id = useId();
  const [setup, setSetup] = useState<RecipeSetup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<FieldSetting[]>([]);
  const [limit, setLimit] = useState("");
  const [busy, setBusy] = useState(false);

  const take = (next: RecipeSetup) => {
    setSetup(next);
    setFields(next.fields);
    setLimit(String(next.limit));
  };
  const taking = useRef(take);
  taking.current = take;

  useEffect(() => {
    let cancelled = false;
    recipeSetupApi
      .load(recipeId)
      .then((next) => {
        if (!cancelled) {
          taking.current(next);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Could not load the setup");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [recipeId]);

  if (error) {
    return <AdminListNote tone="warn">{error}</AdminListNote>;
  }
  if (!setup) {
    return <AdminListNote>Loading…</AdminListNote>;
  }
  if (setup.problem) {
    return <AdminListNote tone="warn">{setup.problem}</AdminListNote>;
  }

  const change = (key: string, delta: Partial<FieldSetting>) =>
    setFields((list) =>
      list.map((field) => (field.key === key ? { ...field, ...delta } : field))
    );

  const save = async () => {
    setBusy(true);
    try {
      take(
        await recipeSetupApi.save(recipeId, { fields, limit: Number(limit) })
      );
      toast.success("Saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save the setup");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="recipe-setup">
      {setup.lastError ? (
        <AdminListNote tone="warn">
          The last run that failed said: {setup.lastError}
        </AdminListNote>
      ) : null}
      <ul className="recipe-setup__fields">
        {fields.map((field) => (
          <li className="recipe-setup__field" key={field.key}>
            <FieldEditor
              field={field}
              onChange={(delta) => change(field.key, delta)}
            />
          </li>
        ))}
      </ul>
      <div className="recipe-setup__limit">
        <label className="admin-field-label" htmlFor={`${id}-limit`}>
          Pictures for each client, each month
        </label>
        <Input
          id={`${id}-limit`}
          max={MAX_MONTHLY_LIMIT}
          min={0}
          onChange={(e) => setLimit(e.target.value)}
          type="number"
          value={limit}
        />
        <p className="recipe-setup__hint">
          Every picture a model makes counts, the ones in between too.
        </p>
      </div>
      <div className="recipe-setup__actions">
        <Button
          disabled={busy || limit.trim() === ""}
          onClick={() => void save()}
          size="sm"
          type="button"
        >
          {busy ? "Saving…" : "Save setup"}
        </Button>
      </div>
      <RecipeClientList
        limit={setup.limit}
        onClients={(clients) =>
          setSetup((current) => (current ? { ...current, clients } : current))
        }
        ready={setup.ready}
        recipeId={recipeId}
        setupClients={setup.clients}
      />
    </div>
  );
}

function FieldEditor({
  field,
  onChange,
}: {
  field: FieldSetting;
  onChange: (delta: Partial<FieldSetting>) => void;
}) {
  const id = useId();
  const isClients = field.mode === "client";
  return (
    <>
      <div className="recipe-setup__row">
        <Input
          aria-label="What this field is called"
          maxLength={MAX_FIELD_LABEL}
          onChange={(e) => onChange({ label: e.target.value })}
          value={field.label}
        />
        <OptionSelect
          aria-label={`Who fills in ${field.label}`}
          onValueChange={(next) => onChange({ mode: next as FieldMode })}
          options={MODES}
          value={field.mode}
          width="fit"
        />
      </div>
      {field.kind === "words" ? (
        <>
          <label className="admin-field-label" htmlFor={`${id}-base`}>
            {isClients ? "Base prompt (the client never sees this)" : "Prompt"}
          </label>
          <textarea
            className="admin-field"
            id={`${id}-base`}
            maxLength={MAX_BASE_WORDS}
            onChange={(e) => onChange({ value: e.target.value })}
            rows={3}
            value={field.value}
          />
          {isClients ? (
            <p className="recipe-setup__hint">
              The client's words go at the end. To put them somewhere else,
              write {CLIENT_TOKEN} there.
            </p>
          ) : null}
        </>
      ) : null}
      {field.kind === "picture" && !isClients ? (
        <FixedPicture
          onPick={(value) => onChange({ value })}
          url={field.value}
        />
      ) : null}
    </>
  );
}

/** The one picture every client's run uses. */
function FixedPicture({
  onPick,
  url,
}: {
  onPick: (url: string) => void;
  url: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    setBusy(true);
    try {
      const done = await portfolioService.uploadImageFile(
        file,
        undefined,
        "boards/uploads"
      );
      onPick(done.url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not upload it");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="recipe-setup__picture">
      {url ? (
        <img
          alt="Used in every run"
          className="recipe-setup__thumb"
          height={64}
          src={optimizedImageSrc(url, 256)}
          width={64}
        />
      ) : null}
      <Button
        disabled={busy}
        onClick={() => input.current?.click()}
        size="sm"
        type="button"
        variant="outline"
      >
        {busy ? "Uploading…" : "Pick the picture"}
      </Button>
      <input
        accept="image/*"
        aria-label="The picture to use"
        hidden
        onChange={(e) => void upload(e)}
        ref={input}
        type="file"
      />
    </div>
  );
}
