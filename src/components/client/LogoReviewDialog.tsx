import { Check, ChevronLeft, ChevronRight, Star, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import type {
  BrandLogoComment,
  BrandLogoOption,
} from "../../../config/brandLogoSelection";
import { logoGround } from "../../../config/brandLogoSelection";
import { MAX_COMMENT_BODY } from "../../../config/comments.js";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";

const RATINGS = [1, 2, 3, 4, 5] as const;

const DAY = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
});

/** "2 clients" or "1 client": a count with its word. */
const counted = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

export function LogoReviewDialog({
  comments,
  onClose,
  onComment,
  onFeedback,
  onReply,
  onSelectOption,
  option,
  options,
  own,
}: {
  comments: BrandLogoComment[];
  onClose: () => void;
  onComment: (body: string) => Promise<boolean>;
  onFeedback: (next: {
    rating?: number | null;
    selected?: boolean;
  }) => Promise<void>;
  onReply?: (id: string, body: string) => Promise<boolean>;
  onSelectOption: (id: string) => void;
  option: BrandLogoOption;
  options: BrandLogoOption[];
  own: boolean;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const current = options.findIndex((item) => item.id === option.id);
  const name = option.label || "Logo option";
  const replies = comments.filter((item) => item.parentId !== null);
  const draft = drafts[option.id] ?? "";

  const move = (step: number) => {
    const next = options[current + step];
    if (next) {
      onSelectOption(next.id);
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body) {
      return;
    }
    setSaving(true);
    if (await onComment(body)) {
      setDrafts((currentDrafts) => ({ ...currentDrafts, [option.id]: "" }));
    }
    setSaving(false);
  };

  return (
    <Dialog onOpenChange={(open) => !open && onClose()} open>
      <DialogContent showCloseButton={false} size="full">
        <div className="logo-review">
          <header className="logo-review__header">
            <div className="logo-review__heading">
              <DialogTitle>Logo review</DialogTitle>
              <span className="logo-review__name">{name}</span>
            </div>
            <Button
              aria-label="Close logo review"
              onClick={onClose}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <X aria-hidden size={18} />
            </Button>
          </header>
          <div className="logo-review__layout">
            <main className="logo-review__main">
              <div className="logo-review__carousel">
                <button
                  aria-label="Previous logo"
                  className="logo-review__arrow"
                  disabled={current <= 0}
                  onClick={() => move(-1)}
                  type="button"
                >
                  <ChevronLeft aria-hidden size={22} />
                </button>
                <img
                  alt={name}
                  className="logo-review__image"
                  data-ground={logoGround(name)}
                  height={720}
                  src={option.url}
                  width={1540}
                />
                <button
                  aria-label="Next logo"
                  className="logo-review__arrow"
                  disabled={current >= options.length - 1}
                  onClick={() => move(1)}
                  type="button"
                >
                  <ChevronRight aria-hidden size={22} />
                </button>
              </div>
              <nav aria-label="Logo options" className="logo-review__gallery">
                {options.map((item) => (
                  <button
                    aria-current={item.id === option.id ? "true" : undefined}
                    aria-label={`Show ${item.label || "logo option"}`}
                    className="logo-review__thumbnail"
                    data-ground={logoGround(item.label)}
                    key={item.id}
                    onClick={() => onSelectOption(item.id)}
                    type="button"
                  >
                    <img
                      alt=""
                      height={96}
                      loading="lazy"
                      src={item.url}
                      width={192}
                    />
                  </button>
                ))}
              </nav>
            </main>
            <aside aria-label="Logo feedback" className="logo-review__sidebar">
              <div className="logo-review__controls">
                <h2>{name}</h2>
                {own ? (
                  <>
                    <Button
                      aria-pressed={option.selected}
                      onClick={() =>
                        void onFeedback({ selected: !option.selected })
                      }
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
                        {option.rating === null
                          ? "Not rated"
                          : `${option.rating} of 5`}
                      </span>
                    </fieldset>
                  </>
                ) : (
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
              </div>
              <section
                aria-label="Comments"
                className="logo-review__discussion"
              >
                <h3 className="logo-selection__heading">
                  Comments <span>{comments.length}</span>
                </h3>
                <div className="logo-review__comments">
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
                </div>
                {own ? (
                  <form
                    className="logo-selection__comment-form"
                    onSubmit={submit}
                  >
                    <label
                      className="sr-only"
                      htmlFor={`logo-comment-${option.id}`}
                    >
                      Comment on {name}
                    </label>
                    <textarea
                      id={`logo-comment-${option.id}`}
                      maxLength={MAX_COMMENT_BODY}
                      onChange={(event) =>
                        setDrafts((currentDrafts) => ({
                          ...currentDrafts,
                          [option.id]: event.target.value,
                        }))
                      }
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
              </section>
            </aside>
          </div>
        </div>
      </DialogContent>
    </Dialog>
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
