import { afterEach, expect, it, vi } from "vitest";
import { runSky } from "../../../src/sites/skyRuntime";

afterEach(() => {
  vi.useRealTimers();
});

/** The sky as a published page runs it: a copy of the script's text. */
const published = new Function(
  `return (${runSky.toString()})`
)() as typeof runSky;

const sky = (config: object) => {
  const section = document.createElement("section");
  section.dataset.sky = JSON.stringify(config);
  section.innerHTML =
    '<div class="site-sky__paint"><canvas class="site-sky__canvas"></canvas></div>';
  const cycle = document.createElement("button");
  cycle.dataset.skyCycle = "";
  document.body.append(section, cycle);
  return {
    cycle,
    done: () => {
      section.remove();
      cycle.remove();
    },
    section,
  };
};

it("starts the sky at the visitor's own time of day", () => {
  for (const [hour, time] of [
    [6, "dawn"],
    [12, "day"],
    [18, "dusk"],
    [23, "night"],
  ] as const) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 5, hour, 30));
    const { cycle, done, section } = sky({ local: true, time: "day" });
    const stop = published(section);
    expect(cycle.dataset.skyNow).toBe(time);
    stop();
    done();
    vi.useRealTimers();
  }
});

it("steps to the next time of day each time the icon is pressed", () => {
  const { cycle, done, section } = sky({ time: "dusk" });
  const stop = published(section);
  expect(cycle.dataset.skyNow).toBe("dusk");
  cycle.click();
  expect(cycle.dataset.skyNow).toBe("night");
  cycle.click();
  expect(cycle.dataset.skyNow).toBe("dawn");
  stop();
  done();
});
