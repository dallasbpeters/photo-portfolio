import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { GuideFilm } from "../../../../src/components/brandGuide/GuideFilm";
import posthog from "../../../../src/lib/posthog";

vi.mock("../../../../src/lib/posthog", () => ({
  default: { capture: vi.fn(), identify: vi.fn(), reset: vi.fn() },
}));

const mount = () => {
  const host = document.createElement("div");
  host.style.width = "800px";
  host.style.setProperty("--guide-bar-h", "0px");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <GuideFilm film={{ label: "Brand film", url: "about:blank" }} />
    )
  );
  return {
    host,
    unmount: () => {
      act(() => root.unmount());
      host.remove();
    },
  };
};

it("loops muted in its card, with a Play button named for the film", () => {
  const { host, unmount } = mount();
  const video = host.querySelector("video");
  expect(video?.muted).toBe(true);
  expect(video?.loop).toBe(true);
  expect(host.querySelector("[aria-label='Play Brand film']")).not.toBeNull();
  unmount();
});

it("moves its Play reel pill with the mouse and back to the middle", () => {
  const { host, unmount } = mount();
  const button = host.querySelector<HTMLButtonElement>(".guide-film__play");
  const pill = host.querySelector<HTMLElement>(".guide-film__play-label");
  expect(pill?.textContent).toBe("Play reel");
  const box = button?.getBoundingClientRect() as DOMRect;
  act(() => {
    button?.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        clientX: box.left + box.width / 2 + 40,
        clientY: box.top + box.height / 2 - 20,
        pointerType: "mouse",
      })
    );
  });
  expect(pill?.style.getPropertyValue("--x")).toBe("40px");
  expect(pill?.style.getPropertyValue("--y")).toBe("-20px");
  expect(button?.dataset.tracking).toBe("true");
  act(() => {
    button?.dispatchEvent(
      new PointerEvent("pointerout", { bubbles: true, pointerType: "mouse" })
    );
  });
  expect(button?.dataset.tracking).toBeUndefined();
  expect(pill?.style.getPropertyValue("--x")).toBe("0px");
  unmount();
});

it("opens full screen with sound and closes back into the card", async () => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  const { host, unmount } = mount();
  const stage = host.querySelector<HTMLElement>(".guide-film__stage");
  act(() =>
    host.querySelector<HTMLButtonElement>(".guide-film__play")?.click()
  );
  expect(stage?.dataset.open).toBe("true");
  expect(getComputedStyle(stage as HTMLElement).position).toBe("fixed");
  expect(host.querySelector("video")?.muted).toBe(false);
  expect(posthog.capture).toHaveBeenCalledWith("brand_film_played", {
    film: "Brand film",
    url: "about:blank",
  });
  expect(document.activeElement?.getAttribute("aria-label")).toBe(
    "Close Brand film"
  );
  expect(document.documentElement.style.overflow).toBe("hidden");

  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  });
  // The stage closes when its shrink finishes. A page in the background on a
  // busy run can hold animation frames back, so play it to its end here.
  act(() => {
    for (const anim of stage?.getAnimations() ?? []) {
      anim.finish();
    }
  });
  await vi.waitFor(() => expect(stage?.dataset.open).toBeUndefined(), {
    timeout: 2000,
  });
  expect(host.querySelector("video")?.muted).toBe(true);
  // The page scroll comes back in an effect's cleanup, which can run a frame
  // after the stage closes.
  await vi.waitFor(
    () => expect(document.documentElement.style.overflow).toBe(""),
    { timeout: 2000 }
  );
  unmount();
  vi.mocked(HTMLMediaElement.prototype.play).mockRestore();
});
