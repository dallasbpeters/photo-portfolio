import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { useCanvasAgent } from "../../../../src/boards/agent/useCanvasAgent";

it("keeps load, reset, send and stop the same across renders", () => {
  const seen: ReturnType<typeof useCanvasAgent>[] = [];
  let bump: () => void = () => undefined;
  function Harness() {
    const [n, set] = useState(0);
    bump = () => set((v) => v + 1);
    seen.push(
      useCanvasAgent({
        board: "b",
        mode: "owner",
        runTool: () => Promise.resolve(null),
      })
    );
    return <p>{n}</p>;
  }
  const host = document.createElement("div");
  document.body.append(host);
  act(() => createRoot(host).render(<Harness />));
  act(() => bump());
  act(() => bump());

  const [first, ...rest] = seen;
  expect(rest.length).toBeGreaterThan(0);
  for (const later of rest) {
    expect(later.load).toBe(first?.load);
    expect(later.reset).toBe(first?.reset);
    expect(later.send).toBe(first?.send);
    expect(later.stop).toBe(first?.stop);
  }
});
