import { expect, it } from "vitest";
import { SAMPLE_RESUME_CONTENT } from "../../config/resumeContent";
import {
  evaluate,
  formatDateRange,
  formatMonthYear,
  lookup,
  repeatEntries,
  testCondition,
} from "../../config/resumeEval";

const scope = {
  job: { company: "Acme", current: true, end: "", start: "2021-03", title: "" },
  resume: {
    ...SAMPLE_RESUME_CONTENT,
    email: "ada@example.com",
    links: [],
    phone: "",
    skills: [{ items: ["One", "", "Two"], name: "Tools" }],
  },
};

it("prints a month as words, and leaves other text alone", () => {
  expect(formatMonthYear("2021-03")).toBe("March 2021");
  expect(formatMonthYear("Spring 2020")).toBe("Spring 2020");
  expect(formatMonthYear("2021-13")).toBe("2021-13");
});

it("prints a date range with what there is of it", () => {
  expect(formatDateRange("2021-03", "2023-01", false)).toBe(
    "March 2021 – January 2023"
  );
  expect(formatDateRange("2021-03", "2023-01", true)).toBe(
    "March 2021 – Present"
  );
  expect(formatDateRange("", "2023-01", false)).toBe("January 2023");
});

it("reads a missing path as nothing, never as the word undefined", () => {
  expect(lookup(scope, "resume.nobody.here")).toBeUndefined();
  expect(evaluate({ kind: "field", path: "resume.nobody.here" }, scope)).toBe(
    ""
  );
  expect(
    evaluate({ kind: "template", value: "{job.company} {x.y}" }, scope)
  ).toBe("Acme ");
});

it("joins only the parts that are filled", () => {
  const parts = [
    { kind: "field", path: "resume.email" },
    { kind: "field", path: "resume.phone" },
    { kind: "static", value: "end" },
  ] as const;
  expect(
    evaluate({ kind: "join", parts: [...parts], separator: " · " }, scope)
  ).toBe("ada@example.com · end");
  expect(
    evaluate({ kind: "fallback", parts: [parts[1], parts[0]] }, scope)
  ).toBe("ada@example.com");
});

it("joins a list, and reads a date range from the scope", () => {
  expect(
    evaluate(
      { kind: "listJoin", separator: ", ", source: "resume.skills.0.items" },
      scope
    )
  ).toBe("One, Two");
  expect(
    evaluate(
      {
        kind: "listJoin",
        path: "name",
        separator: ", ",
        source: "resume.skills",
      },
      scope
    )
  ).toBe("Tools");
  expect(
    evaluate(
      {
        current: "job.current",
        end: "job.end",
        kind: "dateRange",
        start: "job.start",
      },
      scope
    )
  ).toBe("March 2021 – Present");
});

it("drops the prefix when the value is empty", () => {
  const of = (path: string) =>
    evaluate(
      { expr: { kind: "field", path }, kind: "prefixed", prefix: ", " },
      scope
    );
  expect(of("job.company")).toBe(", Acme");
  expect(of("job.title")).toBe("");
});

it("shows a part only when its condition holds", () => {
  expect(testCondition({ kind: "present", path: "resume.email" }, scope)).toBe(
    true
  );
  expect(testCondition({ kind: "present", path: "resume.links" }, scope)).toBe(
    false
  );
  expect(
    testCondition(
      { expr: { kind: "field", path: "job.title" }, kind: "nonEmpty" },
      scope
    )
  ).toBe(false);
});

it("repeats over a list, and over nothing when the source is not a list", () => {
  expect(
    repeatEntries(scope, { as: "skill", source: "resume.skills" })
  ).toHaveLength(1);
  expect(repeatEntries(scope, { as: "x", source: "resume.email" })).toEqual([]);
});
