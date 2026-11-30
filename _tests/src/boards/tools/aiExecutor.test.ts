import { describe, expect, it } from "vitest";
import { createAiExecutor } from "../../../../src/boards/tools/aiExecutor";
import { historyOf } from "../../../../src/boards/tools/history";
import { toolById } from "../../../../src/boards/tools/registry";
import type { Tool, ToolInvocation } from "../../../../src/boards/tools/types";
import type { BoardItem } from "../../../../src/types";

const ORIGINAL_URL = "https://blob.example/original.jpg";

const item = (over: Partial<BoardItem> = {}): BoardItem => ({
  body: null,
  config: null,
  creditName: null,
  creditUrl: null,
  fontSize: null,
  height: 200,
  id: "item-1",
  imageUrl: ORIGINAL_URL,
  kind: "photo",
  nodeType: null,
  photoId: null,
  result: null,
  runError: null,
  runState: null,
  thumbUrl: null,
  width: 300,
  x: 0,
  y: 0,
  z: 1,
  ...over,
});

const invocation = (
  tool: Tool,
  over: Partial<ToolInvocation> = {}
): ToolInvocation => ({
  config: {},
  maskUrl: null,
  prompt: null,
  target: { boardId: "board-1", item: item() },
  tool,
  ...over,
});

const toolNamed = (id: string): Tool => {
  const tool = toolById(id);
  if (!tool) {
    throw new Error(`${id} must be registered`);
  }
  return tool;
};

describe("aiExecutor", () => {
  const generated = {
    description: "a red square",
    height: 512,
    url: "https://blob.example/generated.png",
    width: 512,
  };

  it("refuses an empty restyle before making a paid request", async () => {
    const sent: string[] = [];
    const executor = createAiExecutor({
      generate: (prompt) => {
        sent.push(prompt);
        return Promise.resolve(generated);
      },
    });
    const outcome = await executor(invocation(toolNamed("restyle")));
    expect(outcome.ok).toBe(false);
    expect(sent).toEqual([]);
    const success = await executor(
      invocation(toolNamed("restyle"), {
        config: { model: "lora/woodcut" },
        prompt: "Use a woodcut style and keep the subject",
      })
    );
    expect(success.ok).toBe(true);
    expect(sent).toEqual(["Use a woodcut style and keep the subject"]);
  });

  it("sends the item's image for an edit and appends what came back", async () => {
    const calls: { prompt: string; sourceImageUrl: string | null }[] = [];
    const executor = createAiExecutor({
      generate: (prompt, sourceImageUrl) => {
        calls.push({ prompt, sourceImageUrl });
        return Promise.resolve(generated);
      },
    });

    const outcome = await executor(
      invocation(toolNamed("edit-image"), { prompt: "  make it colder  " })
    );

    if (!outcome.ok) {
      throw new Error(outcome.failure.message);
    }
    expect(calls).toEqual([
      { prompt: "make it colder", sourceImageUrl: ORIGINAL_URL },
    ]);
    expect(historyOf(outcome.result).map((v) => v.url)).toEqual([
      ORIGINAL_URL,
      generated.url,
    ]);
  });

  it("sends no source image for a from-nothing generation", async () => {
    const calls: (string | null)[] = [];
    const executor = createAiExecutor({
      generate: (_prompt, sourceImageUrl) => {
        calls.push(sourceImageUrl);
        return Promise.resolve(generated);
      },
    });
    await executor(
      invocation(toolNamed("generate-image"), { prompt: "a red square" })
    );
    expect(calls).toEqual([null]);
  });

  it("refuses a masked invocation rather than letting the mask be dropped", async () => {
    const executor = createAiExecutor({
      generate: () => Promise.reject(new Error("should not be reached")),
    });
    const outcome = await executor(
      invocation(toolNamed("edit-image"), {
        maskUrl: "https://blob.example/mask.png",
        prompt: "replace the sky",
      })
    );
    if (outcome.ok) {
      throw new Error("expected a failure");
    }
    expect(outcome.failure.code).toBe("unsupported");
  });

  it("forwards the mask for the tool that asked for one", async () => {
    // The whole point of Replace: the bitmap has to reach fal, which routes to
    // its inpainting endpoint on the strength of it. Dropped, the model
    // repaints the entire picture and bills for it.
    const sent: (string | null)[] = [];
    const executor = createAiExecutor({
      generate: (_prompt, _source, _model, maskUrl) => {
        sent.push(maskUrl);
        return Promise.resolve(generated);
      },
    });
    const outcome = await executor(
      invocation(toolNamed("replace-area"), {
        maskUrl: "https://blob.example/mask.png",
        prompt: "a bird",
      })
    );
    expect(outcome.ok).toBe(true);
    expect(sent).toEqual(["https://blob.example/mask.png"]);
  });

  it("sends Replace the picture to paint into, not a blank canvas", async () => {
    // Without a source image the inpaint route is never taken — `generateImage`
    // only masks when there is something to mask — so the prompt would be
    // rendered from nothing and the painted area would mean nothing.
    const sent: (string | null)[] = [];
    const executor = createAiExecutor({
      generate: (_prompt, sourceImageUrl) => {
        sent.push(sourceImageUrl);
        return Promise.resolve(generated);
      },
    });
    await executor(
      invocation(toolNamed("replace-area"), {
        maskUrl: "https://blob.example/mask.png",
        prompt: "a bird",
      })
    );
    expect(sent).toEqual([ORIGINAL_URL]);
  });

  it("refuses a mask on a tool that never asked for one", async () => {
    // Silently dropping it is the failure the whole mask path is written
    // around: a full repaint, a full bill, and a result indistinguishable from
    // a mask painted wrong.
    const executor = createAiExecutor({
      generate: () => Promise.reject(new Error("should not be reached")),
    });
    const outcome = await executor(
      invocation(toolNamed("edit-image"), {
        maskUrl: "https://blob.example/mask.png",
        prompt: "a bird",
      })
    );
    if (outcome.ok) {
      throw new Error("expected a failure");
    }
    expect(outcome.failure.code).toBe("unsupported");
    expect(outcome.failure.message).toContain("part of an image");
  });

  it("passes the endpoint's own words through, since they are already useful", async () => {
    const executor = createAiExecutor({
      generate: () =>
        Promise.reject(
          new Error(
            "Image generation is not configured. Set FAL_API_KEY on the project."
          )
        ),
    });
    const outcome = await executor(
      invocation(toolNamed("edit-image"), { prompt: "warmer" })
    );
    if (outcome.ok) {
      throw new Error("expected a failure");
    }
    expect(outcome.failure.code).toBe("service");
    expect(outcome.failure.message).toContain("FAL_API_KEY");
  });

  it("needs a prompt and says so", async () => {
    const executor = createAiExecutor({
      generate: () => Promise.reject(new Error("should not be reached")),
    });
    const outcome = await executor(invocation(toolNamed("edit-image")));
    if (outcome.ok) {
      throw new Error("expected a failure");
    }
    expect(outcome.failure.code).toBe("missing-input");
  });

  it("reports a cancel while waiting on the model", async () => {
    const controller = new AbortController();
    const executor = createAiExecutor({
      generate: () => new Promise(() => undefined),
    });
    const running = executor(
      invocation(toolNamed("edit-image"), {
        prompt: "warmer",
        signal: controller.signal,
      })
    );
    controller.abort();
    const outcome = await running;
    if (outcome.ok) {
      throw new Error("expected a failure");
    }
    expect(outcome.failure.code).toBe("cancelled");
  });
});
