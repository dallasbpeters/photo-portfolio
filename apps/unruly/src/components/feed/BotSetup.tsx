"use client";
import { useEffect, useState } from "react";
import {
  clearPushedStories,
  type FeedResult,
  type FeedStatus,
  feedStatus,
  makeInboundSecret,
} from "@/app/feed-actions";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import { CopyField } from "./CopyField";

/**
 * Mitch's intel bot pushes its stories to the app, so the app needs no
 * address or login for his server. Four steps: a key, a message for Mitch
 * with both settings in it, the first stories arriving (checked every ten
 * seconds), and switching the Wire to them.
 */

const CHECK_EVERY_MS = 10_000;

const ago = (iso: string | null) => {
  if (!iso) {
    return "never";
  }
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) {
    return "just now";
  }
  return minutes < 60
    ? `${minutes} min ago`
    : new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        month: "short",
      }).format(new Date(iso));
};

const messageFor = (endpoint: string, key: string | null) =>
  [
    "Hi Mitch, can you set these two on the intel-cache and intel-agent containers? Then each briefing and fetch also goes to Unruly Authors.",
    "",
    `UNRULY_WEBHOOK_URL=${endpoint}`,
    `UNRULY_WEBHOOK_SECRET=${key ?? "(paste the key here)"}`,
  ].join("\n");

export function BotSetup({
  endpoint,
  hasKey,
  inUse,
  onUse,
  run,
  status,
}: {
  endpoint: string;
  hasKey: boolean;
  inUse: boolean;
  onUse: () => void;
  run: (job: () => Promise<FeedResult>) => void;
  status: FeedStatus;
}) {
  const [key, setKey] = useState<string | null>(null);
  const [live, setLive] = useState(status);
  const keyed = hasKey || Boolean(key);

  // Once there is a key, check for stories every ten seconds.
  useEffect(() => {
    if (!keyed) {
      return;
    }
    const timer = window.setInterval(() => {
      feedStatus()
        .then(setLive)
        .catch(() => undefined);
    }, CHECK_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [keyed]);

  const makeKey = () =>
    run(async () => {
      const result = await makeInboundSecret();
      setKey(result.secret ?? null);
      return result;
    });
  const { pushed } = live;

  return (
    <ol className="setup-steps">
      <li className="setup-steps__item">
        <div className="setup-step">
          <strong className="setup-step__title">Make a connection key</strong>
          <p className="hint">
            The bot sends this key with every batch, so only it can add stories.
          </p>
          {key ? (
            <Alert
              title="Copy the key now. It won't be shown again."
              variant="primary"
            >
              <CopyField label="Connection key" value={key} />
            </Alert>
          ) : null}
          <div className="actions">
            <Button onClick={makeKey} variant={keyed ? "teritiary" : "primary"}>
              {keyed ? "Make a new key" : "Make the key"}
            </Button>
            {keyed && !key ? (
              <span className="hint">
                A key is set. A new one stops the old one at once.
              </span>
            ) : null}
          </div>
        </div>
      </li>
      <li className="setup-steps__item" data-off={keyed ? undefined : ""}>
        <div className="setup-step">
          <strong className="setup-step__title">
            Send Mitch the two settings
          </strong>
          <CopyField
            label="Message for Mitch"
            lines={5}
            value={messageFor(endpoint, key)}
          />
        </div>
      </li>
      <li className="setup-steps__item" data-off={keyed ? undefined : ""}>
        <div className="setup-step">
          <strong className="setup-step__title">
            Wait for the first stories
          </strong>
          {pushed.count ? (
            <Alert
              title={`Receiving: ${pushed.count} stories, the last ${ago(pushed.last)}.`}
              variant="primary"
            />
          ) : (
            <Alert title="Waiting for the bot.">
              This checks every 10 seconds. Stories come with Mitch's next fetch
              or briefing.
            </Alert>
          )}
        </div>
      </li>
      <li
        className="setup-steps__item"
        data-off={pushed.count ? undefined : ""}
      >
        <div className="setup-step">
          <strong className="setup-step__title">Show them on the Wire</strong>
          <div className="actions">
            {inUse ? (
              <span className="hint">The Wire shows the bot's stories.</span>
            ) : (
              <Button
                disabled={!pushed.count}
                onClick={onUse}
                variant="primary"
              >
                Use the bot's stories
              </Button>
            )}
            {pushed.count ? (
              <Button
                onClick={() => run(clearPushedStories)}
                variant="teritiary"
              >
                Clear the {pushed.count} stories
              </Button>
            ) : null}
          </div>
        </div>
      </li>
    </ol>
  );
}
