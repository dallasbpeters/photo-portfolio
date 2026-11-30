import type { UIMessage } from "ai";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { useAgentThreads } from "../../../../src/boards/agent/useAgentThreads";

const BOARD = "11111111-1111-4111-8111-111111111111";
const OLD = "22222222-2222-4222-8222-222222222222";
const NEW = "33333333-3333-4333-8333-333333333333";

const said = (id: string, role: "assistant" | "user", text: string) =>
  ({ id, parts: [{ text, type: "text" }], role }) as UIMessage;

const earlier = [
  said("1", "user", "Make a cover"),
  said("2", "assistant", "Done"),
];

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

it("opens the last chat again, keeps each reply, and starts a new chat on its own", async () => {
  const saves: { body: Record<string, unknown> }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        saves.push({ body });
        return Promise.resolve(Response.json({ id: body.thread ?? NEW }));
      }
      if (url.includes("thread=")) {
        return Promise.resolve(
          Response.json({
            thread: { id: OLD, messages: earlier, title: "Make a cover" },
          })
        );
      }
      return Promise.resolve(
        Response.json({
          memory: [],
          threads: [
            {
              id: OLD,
              title: "Make a cover",
              updatedAt: "2026-11-29T00:00:00Z",
            },
          ],
        })
      );
    })
  );

  let api: ReturnType<typeof useAgentThreads> | null = null;
  let setMessages: (m: UIMessage[]) => void = () => undefined;
  function Harness() {
    const [messages, set] = useState<UIMessage[]>([]);
    setMessages = set;
    api = useAgentThreads(BOARD, {
      busy: false,
      load: set,
      messages,
      reset: () => set([]),
    });
    return <p data-count={messages.length}>{api.threadId ?? "none"}</p>;
  }
  const host = document.createElement("div");
  document.body.append(host);
  act(() => createRoot(host).render(<Harness />));

  // The last chat is back, and opening it is not a change to keep.
  await vi.waitFor(() => expect(host.textContent).toBe(OLD));
  expect(host.querySelector("p")?.dataset.count).toBe("2");
  expect(saves).toHaveLength(0);

  // A finished reply is kept in the same chat.
  act(() => setMessages([...earlier, said("3", "user", "Bigger")]));
  await vi.waitFor(() => expect(saves).toHaveLength(1));
  expect(saves[0]?.body.thread).toBe(OLD);

  // A new chat starts empty and is kept as a chat of its own.
  act(() => api?.startNew());
  expect(host.textContent).toBe("none");
  act(() => setMessages([said("9", "user", "Something else")]));
  await vi.waitFor(() => expect(saves).toHaveLength(2));
  expect(saves[1]?.body.thread).toBeUndefined();
  await vi.waitFor(() => expect(host.textContent).toBe(NEW));
});

it("opens the last chat once, even when load and reset change every render", async () => {
  const lists: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === "PUT") {
        return Promise.resolve(Response.json({ id: OLD }));
      }
      if (url.includes("thread=")) {
        return Promise.resolve(
          Response.json({
            thread: { id: OLD, messages: earlier, title: "Make a cover" },
          })
        );
      }
      lists.push(url);
      return Promise.resolve(
        Response.json({
          memory: [],
          threads: [
            {
              id: OLD,
              title: "Make a cover",
              updatedAt: "2026-11-29T00:00:00Z",
            },
          ],
        })
      );
    })
  );

  let api: ReturnType<typeof useAgentThreads> | null = null;
  let setMessages: (m: UIMessage[]) => void = () => undefined;
  function Harness() {
    const [messages, set] = useState<UIMessage[]>([]);
    setMessages = set;
    // New functions each render, as useChat's own return value is.
    api = useAgentThreads(BOARD, {
      busy: false,
      load: (m) => set(m),
      messages,
      reset: () => set([]),
    });
    return (
      <p data-count={messages.length} data-opening={String(api.opening)}>
        {api.threadId ?? "none"}
      </p>
    );
  }
  const host = document.createElement("div");
  document.body.append(host);
  act(() => createRoot(host).render(<Harness />));

  await vi.waitFor(() =>
    expect(host.querySelector("p")?.dataset.opening).toBe("false")
  );
  expect(host.querySelector("p")?.dataset.count).toBe("2");

  // A new message stays; the old chat is not put back over it.
  act(() => setMessages([...earlier, said("3", "user", "Bigger")]));
  await new Promise((r) => setTimeout(r, 200));
  expect(host.querySelector("p")?.dataset.count).toBe("3");
  // The list is read once to open, and once after the save, not on a loop.
  expect(lists.length).toBeLessThanOrEqual(2);
  expect(api).not.toBeNull();
});
