import { Check, Star } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import type { LogoEntry } from "../../../config/brandKit";
import type {
  BrandLogoComment,
  BrandLogoOption,
} from "../../../config/brandLogoSelection";
import { MAX_COMMENT_BODY } from "../../../config/comments.js";
import { brandKitsApi } from "../../services/brandKitService";
import {
  brandSharingApi,
  clientBrandsApi,
} from "../../services/clientBrandsApi";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { PageLoader } from "../ui/PageLoader";
import "./BrandLogoSelection.css";

type Logo = Pick<LogoEntry, "label" | "url">;

const RATINGS = [1, 2, 3, 4, 5] as const;

const DAY = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
});

/** "2 clients" or "1 client": a count with its word. */
const counted = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/** The studio curates which saved kit logos clients can review. */
export function BrandLogoSelectionAdmin({
  kitId,
  logos,
}: {
  kitId: string;
  logos: readonly Logo[];
}) {
  const { data, error, mutate } = useSWR(["brand-logo-options", kitId], () =>
    brandSharingApi.logoOptions(kitId)
  );
  const [active, setActive] = useState<Set<string>>(new Set());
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
          {logos.map((logo, index) => {
            const option = data?.options.find((item) => item.url === logo.url);
            const comments = data?.comments.filter(
              (comment) => comment.anchor === option?.id
            );
            return (
              <li className="logo-selection-admin__item" key={logo.url}>
                <label
                  className="logo-selection-admin__choice"
                  htmlFor={`logo-option-${kitId}-${index}`}
                >
                  <Checkbox
                    aria-label={`Include ${logo.label || "this logo"} in client selection`}
                    checked={active.has(logo.url)}
                    id={`logo-option-${kitId}-${index}`}
                    onChange={(event) => {
                      // Read now: the event is gone by the time React updates.
                      const { checked } = event.currentTarget;
                      setActive((current) => {
                        const next = new Set(current);
                        if (checked) {
                          next.add(logo.url);
                        } else {
                          next.delete(logo.url);
                        }
                        return next;
                      });
                    }}
                  />
                  <img
                    alt=""
                    height={64}
                    loading="lazy"
                    src={logo.url}
                    width={128}
                  />
                  <span>{logo.label || "Untitled logo"}</span>
                </label>
                {option ? (
                  <p className="client-portal__note">
                    {option.selectionCount} selected · {option.ratingCount}{" "}
                    rated
                    {option.ratingAverage === null
                      ? ""
                      : ` · average ${option.ratingAverage}/5`}
                  </p>
                ) : null}
                {comments?.map((comment) => (
                  <blockquote
                    className="logo-selection-admin__comment"
                    key={comment.id}
                  >
                    <strong>{comment.author}</strong>
                    <p>{comment.body}</p>
                  </blockquote>
                ))}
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
              comments={data.comments.filter(
                (item) => item.anchor === option.id
              )}
              key={option.id}
              onComment={(body) => comment(option.id, body)}
              onFeedback={(next) => feedback(option, next)}
              onReply={own ? undefined : reply}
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
    </section>
  );
}

function LogoOptionCard({
  comments,
  onComment,
  onFeedback,
  onReply,
  option,
  own,
}: {
  comments: BrandLogoComment[];
  onComment: (body: string) => Promise<boolean>;
  onFeedback: (next: {
    rating?: number | null;
    selected?: boolean;
  }) => Promise<void>;
  onReply?: (id: string, body: string) => Promise<boolean>;
  option: BrandLogoOption;
  own: boolean;
}) {
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.trim()) {
      return;
    }
    setSaving(true);
    const saved = await onComment(draft.trim());
    if (saved) {
      setDraft("");
    }
    setSaving(false);
  };

  const replies = comments.filter((item) => item.parentId);
  const name = option.label || "Logo option";

  return (
    <li
      className="logo-selection__item"
      data-selected={own && option.selected ? "" : undefined}
    >
      <figure className="logo-selection__figure">
        <img
          alt={option.label}
          height={192}
          loading="lazy"
          src={option.url}
          width={640}
        />
        <figcaption>{name}</figcaption>
      </figure>
      {own ? (
        <>
          <Button
            aria-pressed={option.selected}
            onClick={() => void onFeedback({ selected: !option.selected })}
            type="button"
            variant={option.selected ? "default" : "outline"}
          >
            {option.selected ? <Check aria-hidden size={16} /> : null}
            {option.selected ? "Selected" : "Select this logo"}
          </Button>
          <fieldset className="logo-selection__rating">
            <legend>Your rating</legend>
            {RATINGS.map((rating) => (
              <button
                aria-label={`Rate ${name} ${rating} out of 5`}
                aria-pressed={option.rating === rating}
                className="logo-selection__star"
                key={rating}
                // The rating they gave, pressed again, takes it away.
                onClick={() =>
                  void onFeedback({
                    rating: option.rating === rating ? null : rating,
                  })
                }
                type="button"
              >
                <Star
                  aria-hidden
                  fill={
                    option.rating !== null && rating <= option.rating
                      ? "currentColor"
                      : "none"
                  }
                  size={20}
                />
              </button>
            ))}
            <span className="logo-selection__rating-value">
              {option.rating === null ? "Not rated" : `${option.rating} of 5`}
            </span>
          </fieldset>
        </>
      ) : (
        // The studio's preview has no answer of its own: it reads the clients'.
        <dl className="logo-selection__totals">
          <div>
            <dt>Selected by</dt>
            <dd>{counted(option.selectionCount, "client")}</dd>
          </div>
          <div>
            <dt>Rating</dt>
            <dd>
              {option.ratingCount > 0
                ? `${option.ratingAverage} of 5 · ${counted(option.ratingCount, "rating")}`
                : "None yet"}
            </dd>
          </div>
        </dl>
      )}
      <div className="logo-selection__discussion">
        <h3 className="logo-selection__heading">Comments</h3>
        {comments.length === 0 ? (
          <p className="client-portal__note">No comments yet.</p>
        ) : null}
        {comments.map((item) => (
          <article
            className="logo-selection__comment"
            data-reply={replies.includes(item) ? "" : undefined}
            key={item.id}
          >
            <p className="logo-selection__comment-byline">
              <strong>{item.author}</strong>
              <time dateTime={item.createdAt}>
                {DAY.format(new Date(item.createdAt))}
              </time>
            </p>
            <p>{item.body}</p>
            {!own && item.parentId === null && onReply ? (
              <LogoReplyForm
                commentId={item.id}
                onReply={onReply}
                optionName={name}
              />
            ) : null}
          </article>
        ))}
        {own ? (
          <form className="logo-selection__comment-form" onSubmit={submit}>
            <label className="sr-only" htmlFor={`logo-comment-${option.id}`}>
              Comment on {name}
            </label>
            <textarea
              id={`logo-comment-${option.id}`}
              maxLength={MAX_COMMENT_BODY}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="What do you like, or want changed?"
              rows={3}
              value={draft}
            />
            <div className="logo-selection__comment-send">
              <Button
                disabled={saving || !draft.trim()}
                size="sm"
                type="submit"
                variant="outline"
              >
                {saving ? "Sending…" : "Add comment"}
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </li>
  );
}

function LogoReplyForm({
  commentId,
  onReply,
  optionName,
}: {
  commentId: string;
  onReply: (id: string, body: string) => Promise<boolean>;
  optionName: string;
}) {
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const fieldId = `logo-reply-${commentId}`;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.trim()) {
      return;
    }
    setSaving(true);
    const saved = await onReply(commentId, draft.trim());
    if (saved) {
      setDraft("");
    }
    setSaving(false);
  };

  return (
    <form className="logo-selection__comment-form" onSubmit={submit}>
      <label className="sr-only" htmlFor={fieldId}>
        Reply to client comment on {optionName}
      </label>
      <textarea
        id={fieldId}
        maxLength={MAX_COMMENT_BODY}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Reply to the client…"
        rows={2}
        value={draft}
      />
      <div className="logo-selection__comment-send">
        <Button
          disabled={saving || !draft.trim()}
          size="sm"
          type="submit"
          variant="outline"
        >
          {saving ? "Sending…" : "Reply and email"}
        </Button>
      </div>
    </form>
  );
}
