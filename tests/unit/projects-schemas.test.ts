import { describe, expect, test } from "vitest";
import {
  parseGithubRepo,
  parseLinks,
  parseTags,
  projectFormSchema,
  type ProjectFormInput,
} from "@/lib/projects/schemas";

const form: ProjectFormInput = {
  title: "Сайт",
  type: "client",
  client: "",
  summary: "",
  description_md: "",
  priority: "medium",
  deadline: "",
  budget: "",
  color: null,
  tags: "",
  links: [],
  github_repo: "",
};

function errorPaths(input: Partial<ProjectFormInput>) {
  const { error } = projectFormSchema.safeParse({ ...form, ...input });
  return error?.issues.map(({ path }) => path.join("."));
}

describe("project form", () => {
  test("a title is enough; empty fields become null", () => {
    expect(projectFormSchema.parse(form)).toEqual({
      ...form,
      client: null,
      summary: null,
      description_md: null,
      deadline: null,
      budget: null,
      github_repo: null,
      tags: [],
    });
  });

  test("reads filled fields", () => {
    expect(
      projectFormSchema.parse({
        ...form,
        title: "  Сайт ",
        deadline: "2026-12-31",
        budget: "35 000",
        tags: "SEO, #сайт, seo",
        github_repo: "https://github.com/me/site",
      }),
    ).toMatchObject({
      title: "Сайт",
      deadline: "2026-12-31",
      budget: 35_000,
      tags: ["seo", "сайт"],
      github_repo: "me/site",
    });
  });

  test("points at the wrong field", () => {
    expect(errorPaths({ title: "  " })).toEqual(["title"]);
    expect(errorPaths({ budget: "12.5" })).toEqual(["budget"]);
    expect(errorPaths({ deadline: "2026-02-31" })).toEqual(["deadline"]);
    expect(errorPaths({ github_repo: "просто текст" })).toEqual([
      "github_repo",
    ]);
  });

  test("links: adds https, skips empty rows, reports the right row", () => {
    const links = [
      { title: "", url: "" },
      { title: "Figma", url: "figma.com/file/1" },
    ];
    expect(projectFormSchema.parse({ ...form, links }).links).toEqual([
      { title: "Figma", url: "https://figma.com/file/1" },
    ]);
    expect(
      errorPaths({ links: [...links, { title: "Без адреса", url: "" }] }),
    ).toEqual(["links.2.url"]);
    for (const url of ["javascript:alert(1)", "не ссылка", "ссылка"]) {
      expect(errorPaths({ links: [{ title: "", url }] }), url).toEqual([
        "links.0.url",
      ]);
    }
  });
});

describe("parseGithubRepo", () => {
  test.each([
    ["me/site", "me/site"],
    [" https://github.com/me/site.git ", "me/site"],
    ["github.com/me/my.site/tree/main?tab=readme", "me/my.site"],
    ["git@github.com:me/site.git", "me/site"],
  ])("reads %j", (input, expected) => {
    expect(parseGithubRepo(input)).toBe(expected);
  });

  test.each(["", "site", "https://gitlab.com/me/site", "me/..", "me/ site"])(
    "rejects %j",
    (input) => {
      expect(parseGithubRepo(input)).toBeNull();
    },
  );
});

test("parseTags drops empty and repeated tags", () => {
  expect(parseTags(" a, #b ,, A ,")).toEqual(["a", "b"]);
});

test("parseLinks skips broken rows from the database", () => {
  expect(
    parseLinks([
      { title: "Сайт", url: "https://example.com" },
      { title: "Опасная", url: "javascript:alert(1)" },
      { url: 1 },
      null,
    ]),
  ).toEqual([{ title: "Сайт", url: "https://example.com" }]);
  expect(parseLinks({})).toEqual([]);
});
