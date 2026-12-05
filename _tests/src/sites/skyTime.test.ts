import { expect, it } from "vitest";
import { localTime, runSky } from "../../../src/sites/skyRuntime";

const at = (hour: number) => localTime(new Date(2026, 11, 5, hour, 30));

it("starts the sky at the visitor's own time of day", () => {
  expect(at(6)).toBe("dawn");
  expect(at(12)).toBe("day");
  expect(at(18)).toBe("dusk");
  expect(at(23)).toBe("night");
  expect(at(3)).toBe("night");
});

it("steps to the next time of day each time the icon is pressed", () => {
  const section = document.createElement("section");
  section.dataset.sky = JSON.stringify({ time: "dusk" });
  section.innerHTML =
    '<div class="site-sky__paint"><canvas class="site-sky__canvas"></canvas></div>';
  const cycle = document.createElement("button");
  cycle.dataset.skyCycle = "";
  document.body.append(section, cycle);
  const stop = runSky(section);
  expect(cycle.dataset.skyNow).toBe("dusk");
  cycle.click();
  expect(cycle.dataset.skyNow).toBe("night");
  cycle.click();
  expect(cycle.dataset.skyNow).toBe("dawn");
  stop();
  section.remove();
  cycle.remove();
});
