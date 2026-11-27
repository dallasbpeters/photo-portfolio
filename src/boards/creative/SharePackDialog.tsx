import { Check, Copy, Download, ExternalLink, Mail, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { PackSummary } from "../../../config/socialPack";
import type { SocialBrand } from "../../../config/socialPreview";
import { Button } from "../../components/ui/button";
import { Checkbox } from "../../components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { packLink, socialPacksApi } from "../../services/socialPackService";
import type { BoardItem } from "../../types";
import { useSocialPack } from "./useSocialPack";
import "./SharePackDialog.css";

/**
 * Sends a design to a client at every social size: pick the platforms, then
 * make a link they open without signing in (/pack/<token>), or download the
 * zip here. Links already made for this board are listed, and can be turned
 * off.
 */
export function SharePackDialog({
  boardId,
  brand,
  frame,
  items,
  onClose,
  open,
}: {
  boardId: string | undefined;
  brand: SocialBrand | null;
  frame: BoardItem;
  items: BoardItem[];
  onClose: () => void;
  open: boolean;
}) {
  const pack = useSocialPack({ boardId, brand, frame, items });
  const groups = [...new Set(pack.sizes.map((s) => s.group))];
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(groups));
  const [title, setTitle] = useState(
    brand ? `${brand.name} · social` : "Social pack"
  );
  const [note, setNote] = useState("");
  const [links, setLinks] = useState<PackSummary[]>([]);
  const { step } = pack;
  const busy = step.kind === "drawing" || step.kind === "uploading";
  const count = pack.sizes.filter((s) => chosen.has(s.group)).length;

  useEffect(() => {
    if (!(open && boardId) || busy) {
      return;
    }
    let live = true;
    socialPacksApi
      .list(boardId)
      .then((all) => {
        if (live) {
          setLinks(all);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [open, boardId, busy]);

  const toggle = (group: string) =>
    setChosen((now) => {
      const next = new Set(now);
      if (next.has(group)) {
        next.delete(group);
      } else {
        next.add(group);
      }
      return next;
    });

  const copy = async (token: string) => {
    await navigator.clipboard.writeText(packLink(token));
    toast.success("Link copied");
  };

  const turnOff = async (token: string) => {
    if (!boardId) {
      return;
    }
    try {
      await socialPacksApi.revoke(boardId, token);
      setLinks((all) =>
        all.map((l) => (l.token === token ? { ...l, revoked: true } : l))
      );
      toast.success("Link turned off");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't turn it off");
    }
  };

  const mailto = (token: string) =>
    `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(
      `${note ? `${note}\n\n` : ""}Every social size, ready to post: ${packLink(token)}`
    )}`;

  return (
    <Dialog
      onOpenChange={(next) => {
        if (!(next || busy)) {
          pack.reset();
          onClose();
        }
      }}
      open={open}
    >
      <DialogContent layout="form" size="lg">
        <DialogHeader>
          <DialogTitle>Send a social pack</DialogTitle>
          <DialogDescription>
            This design at every size each platform asks for. The client gets a
            link: they can see each one as it will look when posted, and
            download one or all of them.
          </DialogDescription>
        </DialogHeader>

        {step.kind === "shared" ? (
          <div className="share-pack__done">
            <p className="share-pack__ready">
              <Check aria-hidden size={14} /> The link is ready.
            </p>
            <input
              aria-label="Link to the pack"
              className="share-pack__link"
              onFocus={(e) => e.currentTarget.select()}
              readOnly
              value={packLink(step.token)}
            />
            <div className="share-pack__actions">
              <Button onClick={() => void copy(step.token)} size="sm">
                <Copy aria-hidden /> Copy link
              </Button>
              <Button
                onClick={() => {
                  window.location.href = mailto(step.token);
                }}
                size="sm"
              >
                <Mail aria-hidden /> Email
              </Button>
              <Button
                onClick={() =>
                  window.open(packLink(step.token), "_blank", "noopener")
                }
                size="sm"
                variant="default"
              >
                <ExternalLink aria-hidden /> Open
              </Button>
            </div>
          </div>
        ) : (
          <>
            <label className="share-pack__field">
              <span>Title the client sees</span>
              <input
                className="share-pack__input"
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                value={title}
              />
            </label>
            <label className="share-pack__field">
              <span>Note (optional)</span>
              <textarea
                className="share-pack__input"
                maxLength={2000}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                value={note}
              />
            </label>
            <fieldset className="share-pack__groups">
              <legend>Platforms · {count} sizes</legend>
              {groups.map((group) => {
                const n = pack.sizes.filter((s) => s.group === group).length;
                return (
                  <div className="share-pack__group" key={group}>
                    <Checkbox
                      checked={chosen.has(group)}
                      id={`pack-group-${group}`}
                      onChange={() => toggle(group)}
                    />
                    <label htmlFor={`pack-group-${group}`}>{group}</label>
                    <small>{n}</small>
                  </div>
                );
              })}
            </fieldset>
            {busy ? (
              <p aria-live="polite" className="share-pack__progress">
                {step.kind === "drawing" ? "Drawing" : "Uploading"} size{" "}
                {Math.min(step.done + 1, step.total)} of {step.total}…
              </p>
            ) : null}
          </>
        )}

        {links.length > 0 && step.kind !== "shared" ? (
          <section className="share-pack__links">
            <h3>Links sent from this board</h3>
            <ul>
              {links.map((link) => (
                <li className="share-pack__sent" key={link.token}>
                  <span>
                    {link.title} · {link.count} sizes
                    {link.revoked ? " · off" : ""}
                  </span>
                  {link.revoked ? null : (
                    <>
                      <Button
                        onClick={() => void copy(link.token)}
                        size="xs"
                        variant="ghost"
                      >
                        Copy
                      </Button>
                      <Button
                        onClick={() => void turnOff(link.token)}
                        size="xs"
                        tone="danger"
                        variant="ghost"
                      >
                        Turn off
                      </Button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {step.kind === "shared" ? null : (
          <DialogFooter>
            <Button
              disabled={busy || count === 0}
              onClick={() => void pack.download(chosen, title)}
              size="sm"
            >
              <Download aria-hidden /> Download zip
            </Button>
            <Button
              disabled={busy || count === 0 || !boardId}
              onClick={() => void pack.share(chosen, title, note)}
              size="sm"
              variant="default"
            >
              <Send aria-hidden /> Create link
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
