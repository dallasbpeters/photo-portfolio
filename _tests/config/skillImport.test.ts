import { expect, it } from "vitest";
import {
  importedSkill,
  parseSkillMd,
  skillSourceUrls,
} from "../../config/skillImport";

const RAW = "https://raw.githubusercontent.com";

it("reads every way of naming a skill on GitHub", () => {
  expect(skillSourceUrls("acme/tools")).toEqual([
    `${RAW}/acme/tools/HEAD/SKILL.md`,
  ]);
  expect(skillSourceUrls("acme/tools@alt-text")).toEqual([
    `${RAW}/acme/tools/HEAD/skills/alt-text/SKILL.md`,
    `${RAW}/acme/tools/HEAD/alt-text/SKILL.md`,
  ]);
  expect(skillSourceUrls("acme/tools/skills/tagger")).toEqual([
    `${RAW}/acme/tools/HEAD/skills/tagger/SKILL.md`,
  ]);
  expect(
    skillSourceUrls("https://github.com/acme/tools/blob/main/x/SKILL.md")
  ).toEqual([`${RAW}/acme/tools/main/x/SKILL.md`]);
  expect(skillSourceUrls("https://github.com/acme/tools/tree/v2/x")).toEqual([
    `${RAW}/acme/tools/v2/x/SKILL.md`,
  ]);
  expect(skillSourceUrls("https://github.com/acme/tools.git")).toEqual([
    `${RAW}/acme/tools/HEAD/SKILL.md`,
  ]);
});

it("fetches nothing outside GitHub or up out of the repo", () => {
  expect(skillSourceUrls("https://evil.example/acme/tools")).toEqual([]);
  expect(skillSourceUrls("acme/tools/../../etc")).toEqual([]);
  expect(skillSourceUrls("not a repo")).toEqual([]);
});

it("reads a SKILL.md's name, description and instructions", () => {
  const parsed = parseSkillMd(
    '---\nname: "Alt text"\ndescription: Writes alt text for pictures.\n---\n\nDescribe what is in the picture.\n'
  );
  expect(parsed).toEqual({
    body: "Describe what is in the picture.",
    description: "Writes alt text for pictures.",
    name: "Alt text",
  });
  expect(parseSkillMd("# Tagger\n\nTag it.")?.name).toBe("Tagger");
  expect(parseSkillMd("no name here")).toBeNull();
  expect(
    importedSkill(
      { body: "Do it.", description: "What it is.", name: "X" },
      "tags"
    )
  ).toEqual({
    instruction: "What it is.\n\nDo it.",
    name: "X",
    output: "tags",
  });
});

it("takes the install command a skill directory gives", () => {
  expect(skillSourceUrls("npx skills add acme/tools")).toEqual(
    skillSourceUrls("acme/tools")
  );
  expect(skillSourceUrls("npx skills add acme/tools --skill alt-text")).toEqual(
    skillSourceUrls("acme/tools@alt-text")
  );
  expect(skillSourceUrls("npx -y skills add acme/tools -s alt-text")).toEqual(
    skillSourceUrls("acme/tools@alt-text")
  );
  expect(skillSourceUrls("pnpm dlx add-skill acme/tools")).toEqual(
    skillSourceUrls("acme/tools")
  );
  expect(
    skillSourceUrls(
      "npx dp-library-skills add acme/tools@alt-text --output tags"
    )
  ).toEqual(skillSourceUrls("acme/tools@alt-text"));
  expect(
    skillSourceUrls(
      "npx skills add https://github.com/acme/tools/tree/main/x --skill y"
    )
  ).toEqual(skillSourceUrls("https://github.com/acme/tools/tree/main/x"));
});

it("reads --skill with a whole repo's link", () => {
  expect(
    skillSourceUrls(
      "npx skills add https://github.com/acme/tools --skill alt-text"
    )
  ).toEqual(skillSourceUrls("acme/tools@alt-text"));
});

it("finds a skill deep in a repo by its folder's name", async () => {
  const { skillPathIn, skillSearchOf, rawSkillUrl } = await import(
    "../../config/skillImport"
  );
  const paths = [
    "README.md",
    "examples/deploy-content-writer/skills/social-media/SKILL.md",
    "examples/content-builder-agent/skills/social-media/SKILL.md",
    "examples/content-builder-agent/skills/blog-post/SKILL.md",
  ];
  const search = skillSearchOf(
    "npx skills add https://github.com/acme/agents --skill social-media"
  );
  expect(search).toEqual({
    name: "social-media",
    owner: "acme",
    repo: "agents",
  });
  const path = skillPathIn(paths, search?.name ?? null);
  expect(path).toBe(
    "examples/deploy-content-writer/skills/social-media/SKILL.md"
  );
  expect(skillPathIn(paths, null)).toBeNull();
  expect(skillPathIn(["one/SKILL.md"], null)).toBe("one/SKILL.md");
  expect(
    rawSkillUrl({ name: null, owner: "acme", repo: "agents" }, "../x")
  ).toBeNull();
  expect(
    skillSearchOf("https://github.com/acme/agents/blob/main/SKILL.md")
  ).toBeNull();
});
