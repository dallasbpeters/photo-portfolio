import { Check } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import type { LogoEntry } from "../../config/brandKit";
import {
  type BrandLogoOption,
  logoGround,
} from "../../config/brandLogoSelection";
import type { Ground } from "../../config/logoSet";
import { brandKitsApi } from "../../services/brandKitService";
import {
  brandSharingApi,
  clientBrandsApi,
} from "../../services/clientBrandsApi";
import { ChooseGround } from "../admin/BrandKitChosenLogo";
import { Button } from "../ui/button";
import { PageLoader } from "../ui/PageLoader";
import { CommentBody } from "./CommentBody";
import { CommentEditor } from "./CommentEditor";
import { LogoReviewDialog } from "./LogoReviewDialog";
import "./BrandLogoSelection.css";

type Logo = Pick<LogoEntry, "chosenFor" | "label" | "url">;

/** Light and Dark toggles on a pick, when the studio can choose. */
function PickUse({
  logo,
  onUse,
}: {
  logo: Logo;
  onUse?: (url: string, ground: Ground) => void;
}) {
  if (!onUse) {
    return null;
  }
  return (
    <div className="logo-selection-admin__use">
      <ChooseGround
        logo={logo as LogoEntry}
        onToggle={(ground) => onUse(logo.url, ground)}
      />
    </div>
  );
}

/** The studio curates which saved kit logos clients can review. */
export function BrandLogoSelectionAdmin({
  kitId,
  logos,
  onUse,
}: {
  kitId: string;
  logos: readonly Logo[];
  /** Makes a pick the brand's logo on a ground, everywhere it is placed. */
  onUse?: (url: string, ground: Ground) => void;
}) {
  const { data, error, mutate } = useSWR(["brand-logo-options", kitId], () =>
    brandSharingApi.logoOptions(kitId)
  );
  const [active, setActive] = useState<Set<string>>(new Set());
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [posting, setPosting] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setActive(
      new Set(
        data?.options.filter((item) => item.active).map((item) => item.url) ??
          []
      )
    );
  }, [data]);

  const save = async () => {
    setSaving(true);
    try {
      await brandSharingApi.saveLogoOptions(
        kitId,
        logos.filter((logo) => active.has(logo.url))
      );
      await mutate();
      toast.success("Logo options saved");
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not save logo options"
      );
    } finally {
      setSaving(false);
    }
  };

  const postComment = async (
    event: FormEvent<HTMLFormElement>,
    optionId: string
  ) => {
    event.preventDefault();
    const body = (drafts[optionId] ?? "").trim();
    if (!body) {
      return;
    }
    setPosting(optionId);
    try {
      const result = await brandKitsApi.comment(kitId, {
        anchor: optionId,
        body,
        comment: "add",
        emailClients: true,
        section: "Logo selection",
      });
      setDrafts((current) => ({ ...current, [optionId]: "" }));
      await mutate();
      toast[result.emailed === false ? "error" : "success"](
        result.emailed === false
          ? "Comment posted, but the client email could not be sent"
          : "Comment posted and emailed to the client"
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not post comment");
    } finally {
      setPosting(null);
    }
  };

  if (!(data || error)) {
    return <PageLoader label="Loading logo selection" size={20} />;
  }

  return (
    <section className="logo-selection-admin">
      <p className="client-portal__note">
        Choose which logos clients can review. Their selections, ratings, and
        comments stay attached to each option.
      </p>
      {error ? (
        <p className="client-portal__note">
          {error instanceof Error
            ? error.message
            : "Could not load logo options."}
        </p>
      ) : null}
      {logos.length > 0 ? (
        <ul className="logo-selection-admin__list">
          {logos.map((logo) => {
            const option = data?.options.find((item) => item.url === logo.url);
            const comments = data?.comments.filter(
              (comment) => comment.anchor === option?.id
            );
            const selected = active.has(logo.url);
            return (
              <li className="logo-selection-admin__item" key={logo.url}>
                <button
                  aria-pressed={selected}
                  className="logo-selection-admin__choice"
                  onClick={() => {
                    setActive((current) => {
                      const next = new Set(current);
                      if (current.has(logo.url)) {
                        next.delete(logo.url);
                      } else {
                        next.add(logo.url);
                      }
                      return next;
                    });
                  }}
                  type="button"
                >
                  <img
                    alt=""
                    height={120}
                    loading="lazy"
                    src={logo.url}
                    width={128}
                  />
                  <span>{logo.label || "Untitled logo"}</span>
                </button>
                {option ? (
                  <p className="client-portal__note">
                    {option.selectionCount} selected · {option.ratingCount}{" "}
                    rated
                    {option.ratingAverage === null
                      ? ""
                      : ` · average ${option.ratingAverage}/5`}
                  </p>
                ) : null}
                <PickUse logo={logo} onUse={onUse} />
                {comments?.map((comment) => (
                  <blockquote
                    className="logo-selection-admin__comment"
                    key={comment.id}
                  >
                    <strong>{comment.author}</strong>
                    <CommentBody body={comment.body} />
                  </blockquote>
                ))}
                {option ? (
                  <form
                    className="logo-selection-admin__comment-form"
                    onSubmit={(event) => void postComment(event, option.id)}
                  >
                    <CommentEditor
                      label={`Comment on ${logo.label || "this logo"}`}
                      onChange={(body) =>
                        setDrafts((current) => ({
                          ...current,
                          [option.id]: body,
                        }))
                      }
                      placeholder="Start a conversation about this logo…"
                      value={drafts[option.id] ?? ""}
                    />
                    <Button
                      disabled={
                        posting === option.id || !drafts[option.id]?.trim()
                      }
                      size="sm"
                      type="submit"
                      variant="outline"
                    >
                      {posting === option.id ? "Posting…" : "Post comment"}
                    </Button>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="client-portal__note">
          Add logo files to this brand kit first.
        </p>
      )}
      <Button
        disabled={saving || !data}
        onClick={() => void save()}
        type="button"
      >
        {saving ? "Saving…" : "Save logo options"}
      </Button>
    </section>
  );
}

/** The client rates, discusses, and selects the logo options the studio shared. */
export function BrandLogoSelection({
  kitId,
  own,
}: {
  kitId: string;
  /** False in admin preview: show the client view without submitting as them. */
  own: boolean;
}) {
  const [openOptionId, setOpenOptionId] = useState<string | null>(null);
  const { data, error, mutate } = useSWR(
    ["client-logo-selection", kitId, own],
    () => clientBrandsApi.logoSelection(kitId)
  );

  const feedback = async (
    option: BrandLogoOption,
    next: { rating?: number | null; selected?: boolean }
  ) => {
    if (!own) {
      return;
    }
    try {
      await clientBrandsApi.logoFeedback(kitId, option.id, next);
      await mutate();
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not save your choice"
      );
    }
  };

  const comment = async (optionId: string, body: string): Promise<boolean> => {
    try {
      await clientBrandsApi.logoComment(kitId, optionId, body);
      await mutate();
      return true;
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not save your comment"
      );
      return false;
    }
  };

  const reply = async (id: string, body: string): Promise<boolean> => {
    try {
      const result = await brandKitsApi.comment(kitId, {
        body,
        comment: "reply",
        id,
      });
      await mutate();
      toast[result.emailed ? "success" : "error"](
        result.emailed
          ? "Reply sent and emailed to the client"
          : "Reply saved, but the email could not be sent"
      );
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not reply");
      return false;
    }
  };

  if (!(data || error)) {
    return <PageLoader label="Loading logo options" />;
  }
  const openOption = data?.options.find((item) => item.id === openOptionId);

  return (
    <section className="client-area__section logo-selection">
      <header className="client-area__head">
        <div>
          <h2 className="client-area__title">Logo selection</h2>
          <p className="client-portal__note">
            {own
              ? "Select the logos you want to use, rate each one, and leave a comment. Your answers are saved as you make them."
              : "What the brand's clients selected, how they rated each logo, and what they said."}
          </p>
          {own && data?.options.length ? (
            <p aria-live="polite" className="logo-selection__count">
              {data.options.filter((option) => option.selected).length} of{" "}
              {data.options.length} selected
            </p>
          ) : null}
        </div>
      </header>
      {error ? (
        <p className="client-portal__note">
          {error instanceof Error
            ? error.message
            : "Could not load logo options."}
        </p>
      ) : null}
      {data?.options.length ? (
        <ul className="logo-selection__grid">
          {data.options.map((option) => (
            <LogoOptionCard
              key={option.id}
              onOpen={() => setOpenOptionId(option.id)}
              option={option}
              own={own}
            />
          ))}
        </ul>
      ) : (
        <p className="client-portal__note">
          The studio hasn’t added any logo options yet.
        </p>
      )}
      {openOption ? (
        <LogoReviewDialog
          comments={
            data?.comments.filter((item) => item.anchor === openOption.id) ?? []
          }
          onClose={() => setOpenOptionId(null)}
          onComment={(body) => comment(openOption.id, body)}
          onFeedback={(next) => feedback(openOption, next)}
          onReply={own ? undefined : reply}
          onSelectOption={setOpenOptionId}
          option={openOption}
          options={data?.options ?? []}
          own={own}
        />
      ) : null}
    </section>
  );
}

function LogoOptionCard({
  onOpen,
  option,
  own,
}: {
  onOpen: () => void;
  option: BrandLogoOption;
  own: boolean;
}) {
  const name = option.label || "Logo option";

  return (
    <li
      className="logo-selection__item"
      data-selected={own && option.selected ? "" : undefined}
    >
      <button
        aria-label={`Review ${name}`}
        className="logo-selection__open"
        onClick={onOpen}
        type="button"
      >
        <figure className="logo-selection__figure">
          <img
            alt=""
            data-ground={logoGround(name)}
            height={192}
            loading="lazy"
            src={option.url}
            width={640}
          />
          <figcaption>{name}</figcaption>
        </figure>
        {own && option.selected ? (
          <span className="logo-selection__selected">
            <Check aria-hidden size={16} /> Selected
          </span>
        ) : null}
      </button>
    </li>
  );
}
