// Checks that what the command files tell the agent about the Archgate CLI
// is true of the installed CLI: the subcommands and flags exist, and the
// JSON output has the fields the commands describe.
import { describe, expect, test } from "bun:test";
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import {
  archgateInvocations,
  makeArchgateProject,
  mustRun,
  readManifest,
  readText,
  run,
} from "./helpers";

const manifest = readManifest();
const invocations = [
  ...new Set(
    manifest.provides.commands.flatMap((c) => archgateInvocations(readText(c.file)))
  ),
];

describe("archgate invocations in the command files", () => {
  test("there are some to check", () => {
    expect(invocations.length).toBeGreaterThan(3);
  });

  test.each(invocations)("`%s` uses real subcommands and flags", (line) => {
    const words = line.split(" ").slice(1);
    const subcommand = words.filter((w) => /^[a-z][a-z-]*$/u.test(w));
    // Stop at the first argument that is not a subcommand (an ID, a path...).
    const path: string[] = [];
    for (const word of subcommand) {
      const help = run(["archgate", ...path, word, "--help"], process.cwd());
      if (help.exitCode !== 0 || !help.stdout.includes("Usage:")) break;
      path.push(word);
    }
    const help = mustRun(["archgate", ...path, "--help"], process.cwd()).stdout;
    const flags = words.filter((w) => w.startsWith("--") && w !== "--version");
    for (const flag of flags) expect(help).toContain(flag);
  });
});

describe("archgate output the commands rely on", () => {
  test("adr list --json gives id, title, domain and rules", () => {
    const project = makeArchgateProject();
    const list = JSON.parse(
      mustRun(["archgate", "adr", "list", "--json"], project).stdout
    ) as Record<string, unknown>[];
    expect(list[0]).toMatchObject({
      id: "GEN-001",
      title: expect.any(String),
      domain: "general",
      rules: true,
    });
  });

  test("adr show prints frontmatter with files globs", () => {
    const project = makeArchgateProject();
    const { stdout } = mustRun(["archgate", "adr", "show", "GEN-001"], project);
    expect(stdout).toContain("files:");
    expect(stdout).toContain("## Do's and Don'ts");
  });

  test("check exits 0 with pass: true on a clean project", () => {
    const project = makeArchgateProject();
    const result = run(["archgate", "check", "--output", "json"], project);
    expect(result.exitCode).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ pass: true, failed: 0 });
  });

  test("check exits 1 and reports the fields the check command reads", () => {
    const project = makeArchgateProject();
    appendFileSync(join(project, "src", "app.ts"), "// TODO: remove\n");
    mustRun(["git", "add", "-A"], project);

    const result = run(["archgate", "check", "--output", "json"], project);
    expect(result.exitCode).toBe(1);

    const report = JSON.parse(result.stdout);
    expect(report).toMatchObject({
      pass: false,
      failed: expect.any(Number),
      errors: expect.any(Number),
      warnings: expect.any(Number),
      truncated: false,
    });
    expect(report.results[0]).toMatchObject({
      adrId: "GEN-001",
      ruleId: "no-todo",
      description: expect.any(String),
      status: "fail",
    });
    expect(report.results[0].violations[0]).toMatchObject({
      file: "src/app.ts",
      line: 4,
      message: expect.any(String),
      fix: expect.any(String),
      severity: "error",
    });
  });

  test("adr create writes a template with the sections the adr command fills", async () => {
    const project = makeArchgateProject();
    const result = mustRun(
      [
        "archgate", "adr", "create", "--title", "Use Bun", "--domain", "general",
        "--files", "src/**/*.ts", "--json",
      ],
      project
    );
    const created = JSON.parse(result.stdout) as { id: string; filePath: string };
    expect(created.id).toMatch(/^GEN-\d+$/u);
    expect(created.id).not.toBe("GEN-001");

    const adr = await Bun.file(created.filePath).text();
    expect(adr).toStartWith("---\n");
    expect(adr).toContain('files: ["src/**/*.ts"]');
    const sections = [
      ...readText("commands/speckit.archgate.adr.md").matchAll(/^\d+\. `## ([^`]+)`/gmu),
    ];
    expect(sections.length).toBeGreaterThan(0);
    for (const [, heading] of sections) expect(adr).toContain(`## ${heading}`);
  });
});
