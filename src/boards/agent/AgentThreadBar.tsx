import type { ThreadSummary } from "../../../config/agentMemory";
import { Button } from "../../components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";

/**
 * The assistant's past conversations on this board: which one is open, the
 * others to go back to, and a new one. Under the panel's header.
 */
export function AgentThreadBar({
  disabled,
  onNew,
  onOpen,
  threadId,
  threads,
}: {
  disabled: boolean;
  onNew: () => void;
  onOpen: (id: string) => void;
  threadId: string | null;
  threads: ThreadSummary[];
}) {
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
    });
  return (
    <div className="owner-agent__threads">
      <Select
        disabled={disabled || threads.length === 0}
        onValueChange={(value) => {
          if (typeof value === "string" && value !== threadId) {
            onOpen(value);
          }
        }}
        value={threadId}
      >
        <SelectTrigger aria-label="Past chats" size="sm" tone="board">
          <SelectValue
            placeholder={
              threads.length > 0
                ? `Past chats (${threads.length})`
                : "No past chats yet"
            }
          >
            {(id: string | null) =>
              threads.find((t) => t.id === id)?.title ?? "New chat"
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent fit="content">
          {threads.map((t) => (
            <SelectItem key={t.id} value={t.id}>
              <span className="owner-agent__thread">
                <span className="owner-agent__thread-title">{t.title}</span>
                <span className="owner-agent__thread-day">
                  {day(t.updatedAt)}
                </span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button disabled={disabled} onClick={onNew} type="button" variant="ghost">
        New chat
      </Button>
    </div>
  );
}
