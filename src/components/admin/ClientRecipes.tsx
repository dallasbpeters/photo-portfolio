import { Check, Download, Plus, Upload } from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  useId,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { CLIENT_UPLOAD_PREFIX } from "../../../config/clientPortal";
import {
  type ClientField,
  type ClientRecipe,
  type ClientRun,
  type ClientRunImage,
  MAX_CLIENT_WORDS,
} from "../../../config/clientRecipes";
import { downloadImage } from "../../boards/io/downloadImage";
import { clientRecipesApi } from "../../services/clientRecipesApi";
import { portfolioService } from "../../services/portfolioService";
import { optimizedImageSrc } from "../OptimizedImage";
import { Button } from "../ui/button";
import { OptionSelect } from "../ui/option-select";
import { useClientRecipes } from "./useClientRecipes";
import "./ClientPortal.css";
import "./ClientRecipes.css";

interface Library {
  id: string;
  name: string;
}
type Save = (
  run: ClientRun,
  url: string,
  collectionId?: string
) => Promise<Library>;

/**
 * The client's own place to make pictures: each recipe shared with them, as
 * the few fields that are theirs, with everything they have made under it.
 *
 * `preview` is the admin looking at one brand: the recipes shared with its
 * clients, as a client first sees them, with Generate turned off.
 */
export function ClientRecipes({ preview }: { preview?: string }) {
  return preview ? <PreviewRecipes kitId={preview} /> : <OwnRecipes />;
}

function OwnRecipes() {
  const { list, save, start } = useClientRecipes();

  // Anything but a client's own list (an admin is answered with theirs) draws
  // nothing rather than taking the page down.
  if (!(list && Array.isArray(list.recipes) && list.recipes.length > 0)) {
    return null;
  }
  return (
    <section className="client-portal client-recipes">
      <h2 className="client-portal__title">Assigned recipes</h2>
      {list.recipes.map((recipe) => (
        <RecipeView
          key={recipe.id}
          libraries={list.libraries}
          onSave={save}
          onStart={(inputs) => start(recipe.id, inputs)}
          recipe={recipe}
        />
      ))}
    </section>
  );
}

const noSave: Save = () => Promise.reject(new Error("Not in a preview"));
const noStart = () => Promise.resolve();

function PreviewRecipes({ kitId }: { kitId: string }) {
  const { data, error } = useSWR(["brand-recipes", kitId], () =>
    clientRecipesApi.preview(kitId)
  );
  if (!(data || error)) {
    return null;
  }
  const recipes = data?.recipes ?? [];
  return (
    <section className="client-portal client-recipes">
      <h2 className="client-portal__title">Assigned recipes</h2>
      <p className="client-portal__note">
        {recipes.length > 0
          ? "What this brand's clients see. Generate works only for them."
          : "No recipe is shared with this brand's clients yet. Share one from a recipe's Clients setup."}
      </p>
      {recipes.map((recipe) => (
        <RecipeView
          key={recipe.id}
          libraries={[]}
          onSave={noSave}
          onStart={noStart}
          preview
          recipe={recipe}
        />
      ))}
    </section>
  );
}

function RecipeView({
  libraries,
  onSave,
  onStart,
  preview = false,
  recipe,
}: {
  libraries: Library[];
  onSave: Save;
  onStart: (inputs: Record<string, string>) => Promise<void>;
  /** The admin's look: the fields show, nothing can be made. */
  preview?: boolean;
  recipe: ClientRecipe;
}) {
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [starting, setStarting] = useState(false);
  const running = recipe.runs.some((run) => run.status === "running");
  const isMissing = recipe.fields.some(
    (field) => field.required && !inputs[field.key]?.trim()
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setStarting(true);
    try {
      await onStart(inputs);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not start");
    } finally {
      setStarting(false);
    }
  };

  return (
    <article className="client-portal__collection">
      <header>
        <h3 className="client-portal__name">{recipe.name}</h3>
        <p className="client-portal__note">
          {recipe.left} of {recipe.limit} pictures left this month
        </p>
      </header>
      <form className="client-recipes__form" onSubmit={submit}>
        <fieldset className="client-recipes__fields" disabled={preview}>
          {recipe.fields.map((field) => (
            <FieldInput
              field={field}
              key={field.key}
              onChange={(value) =>
                setInputs((current) => ({ ...current, [field.key]: value }))
              }
              recipeId={recipe.id}
              value={inputs[field.key] ?? ""}
            />
          ))}
        </fieldset>
        <div className="client-portal__actions">
          <Button
            disabled={
              preview || starting || running || isMissing || recipe.left === 0
            }
            type="submit"
          >
            {starting || running ? "Making your picture…" : "Generate"}
          </Button>
        </div>
      </form>
      <ul className="client-portal__grid">
        {recipe.runs.map((run) => (
          <RunTiles
            key={run.id}
            libraries={libraries}
            name={recipe.name}
            onSave={onSave}
            run={run}
          />
        ))}
      </ul>
    </article>
  );
}

function FieldInput({
  field,
  onChange,
  recipeId,
  value,
}: {
  field: ClientField;
  onChange: (value: string) => void;
  recipeId: string;
  value: string;
}) {
  const id = useId();
  if (field.kind === "picture") {
    return (
      <PictureInput
        label={field.label}
        onChange={onChange}
        recipeId={recipeId}
        value={value}
      />
    );
  }
  return (
    <div className="client-recipes__field">
      <label className="client-recipes__label" htmlFor={id}>
        {field.label}
        {field.required ? "" : " (you can leave this empty)"}
      </label>
      <textarea
        className="client-portal__field"
        id={id}
        maxLength={MAX_CLIENT_WORDS}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        value={value}
      />
    </div>
  );
}

function PictureInput({
  label,
  onChange,
  recipeId,
  value,
}: {
  label: string;
  onChange: (url: string) => void;
  recipeId: string;
  value: string;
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
      const { url } = await portfolioService.uploadImageFile(
        file,
        undefined,
        `${CLIENT_UPLOAD_PREFIX}/recipes/${recipeId}`
      );
      onChange(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not upload it");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="client-recipes__field">
      <span className="client-recipes__label">{label}</span>
      <div className="client-recipes__picture">
        {value ? (
          <img
            alt={label}
            className="client-recipes__preview"
            height={96}
            src={optimizedImageSrc(value, 256)}
            width={96}
          />
        ) : null}
        <Button
          aria-busy={busy}
          disabled={busy}
          onClick={() => input.current?.click()}
          size="sm"
          type="button"
          variant="outline"
        >
          <Upload aria-hidden size={14} />
          {busy ? "Uploading…" : "Choose a picture"}
        </Button>
        <input
          accept="image/*"
          aria-label={label}
          hidden
          onChange={(e) => void upload(e)}
          ref={input}
          type="file"
        />
      </div>
    </div>
  );
}

/** One run: its pictures as they arrive, and what it is doing until then. */
function RunTiles({
  libraries,
  name,
  onSave,
  run,
}: {
  libraries: Library[];
  name: string;
  onSave: Save;
  run: ClientRun;
}) {
  return (
    <>
      {run.status === "running" ? (
        <li className="client-recipes__waiting" role="status">
          Making it: step {Math.min(run.step + 1, run.steps)} of {run.steps}.
          This can take some minutes.
        </li>
      ) : null}
      {run.error ? (
        <li className="client-recipes__waiting" role="alert">
          {run.error}
        </li>
      ) : null}
      {run.images.map((image) => (
        <li key={image.url}>
          <PictureTile
            image={image}
            libraries={libraries}
            name={name}
            onSave={(collectionId) => onSave(run, image.url, collectionId)}
          />
        </li>
      ))}
    </>
  );
}

function PictureTile({
  image,
  libraries,
  name,
  onSave,
}: {
  image: ClientRunImage;
  libraries: Library[];
  name: string;
  onSave: (collectionId?: string) => Promise<Library>;
}) {
  const [busy, setBusy] = useState(false);

  const save = async (collectionId?: string) => {
    setBusy(true);
    try {
      const library = await onSave(collectionId);
      toast.success(`Added to ${library.name}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not add the picture");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="client-recipes__tile">
      <a href={image.url} rel="noopener" target="_blank">
        <img
          alt={`Made with ${name}`}
          className="client-portal__thumb client-recipes__result"
          height={image.height ?? 240}
          loading="lazy"
          src={optimizedImageSrc(image.url, 640)}
          width={image.width ?? 320}
        />
      </a>
      <div className="client-recipes__tile-actions">
        <Button
          aria-label="Download"
          onClick={() => void downloadImage(image.url, name)}
          size="icon-sm"
          title="Download"
          type="button"
          variant="ghost"
        >
          <Download aria-hidden size={14} />
        </Button>
        <SaveControl
          busy={busy}
          libraries={libraries}
          onSave={(collectionId) => void save(collectionId)}
          saved={image.saved}
        />
      </div>
    </div>
  );
}

/** A button, or a choice when the client has more than one collection. */
function SaveControl({
  busy,
  libraries,
  onSave,
  saved,
}: {
  busy: boolean;
  libraries: Library[];
  onSave: (collectionId?: string) => void;
  saved: boolean;
}) {
  if (saved) {
    return (
      <span className="client-portal__count">
        <Check aria-hidden size={14} />
        In your library
      </span>
    );
  }
  if (libraries.length > 1) {
    return (
      <OptionSelect
        aria-label="Add to library"
        disabled={busy}
        onValueChange={onSave}
        options={libraries.map(({ id, name }) => ({ label: name, value: id }))}
        placeholder="Add to library"
        value=""
        width="fit"
      />
    );
  }
  return (
    <Button
      disabled={busy}
      onClick={() => onSave()}
      size="sm"
      type="button"
      variant="outline"
    >
      <Plus aria-hidden size={14} />
      Add to library
    </Button>
  );
}
