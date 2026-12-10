import { mkdtemp, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { cleanNames, safeName } from "../../electron/kitNames.mjs";

it("renames a file the sync can't use as it is to its clean name", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "kit-"));
  await writeFile(path.join(dir, "Loop [2.17] by MusicalSmile.wav"), "x");
  await writeFile(path.join(dir, "Plain.wav"), "y");
  const names = await cleanNames(dir, await readdir(dir));
  expect(names.sort()).toEqual(["Loop 2.17 by MusicalSmile.wav", "Plain.wav"]);
  expect((await readdir(dir)).sort()).toEqual(names.sort());
  expect(safeName("Loop [2.17] by MusicalSmile.wav")).toBe(
    "Loop 2.17 by MusicalSmile.wav"
  );
});

it("leaves a name alone when its clean form is already taken", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "kit-"));
  await writeFile(path.join(dir, "A [1].wav"), "x");
  await writeFile(path.join(dir, "A 1 .wav"), "y");
  await writeFile(path.join(dir, "A 1.wav"), "z");
  const names = await cleanNames(dir, ["A [1].wav", "A 1.wav"]);
  expect(names).toContain("A [1].wav");
});
