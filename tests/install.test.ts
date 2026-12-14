// Installs the extension into a real Spec Kit project with the `specify` CLI
// and checks what Spec Kit generated.
import { beforeAll, describe, expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT, mustRun, readManifest, tempDir } from "./helpers";

const manifest = readManifest();

interface ExtensionsYml {
  installed: string[];
  hooks: Record<
    string,
    { extension: string; command: string; enabled: boolean; optional: boolean }[]
  >;
}

let project: string;

beforeAll(() => {
  project = tempDir("speckit-project");
  mustRun(["git", "init", "-q"], project);
  mustRun(
    [
      "specify", "init", "--here", "--force", "--non-interactive",
      "--integration", "claude", "--script", "sh", "--ignore-agent-tools",
    ],
    project
  );
  mustRun(["specify", "extension", "add", "--dev", ROOT], project);
});

describe("specify extension add --dev", () => {
  test("lists the extension as installed and enabled", () => {
    const { stdout } = mustRun(["specify", "extension", "list"], project);
    expect(stdout).toContain(manifest.extension.name);
    expect(stdout).toContain(`v${manifest.extension.version}`);
    expect(stdout).toContain("Enabled");
  });

  test("registers every hook in .specify/extensions.yml", () => {
    const registry = Bun.YAML.parse(
      readFileSync(join(project, ".specify", "extensions.yml"), "utf8")
    ) as ExtensionsYml;
    expect(registry.installed).toContain(manifest.extension.id);
    for (const [event, hook] of Object.entries(manifest.hooks)) {
      const entry = registry.hooks[event]?.find(
        (h) => h.extension === manifest.extension.id
      );
      expect(entry?.command).toBe(hook.command);
      expect(entry?.enabled).toBe(true);
      expect(entry?.optional).toBe(hook.optional ?? true);
    }
  });

  describe.each(manifest.provides.commands)("$name", (command) => {
    const skill = () =>
      join(project, ".claude", "skills", command.name.replaceAll(".", "-"), "SKILL.md");

    test("is rendered as a Claude skill", () => {
      expect(existsSync(skill())).toBe(true);
    });

    test("has no unresolved cross-reference placeholders", () => {
      expect(readFileSync(skill(), "utf8")).not.toMatch(/__SPECKIT_COMMAND_/u);
    });
  });

  test("copies only the files the extension needs at runtime", () => {
    const installed = readdirSync(
      join(project, ".specify", "extensions", manifest.extension.id)
    )
      // Spec Kit's own marker for --dev installs.
      .filter((name) => name !== ".specify-dev")
      .sort();
    expect(installed).toEqual(
      ["CHANGELOG.md", "LICENSE", "README.md", "commands", "extension.yml"].sort()
    );
  });

  test("the prerequisites script the commands call exists", () => {
    expect(
      existsSync(join(project, ".specify", "scripts", "bash", "check-prerequisites.sh"))
    ).toBe(true);
  });

  test("the prerequisites script resolves the feature paths", () => {
    const feature = join("specs", "001-demo");
    mustRun(["mkdir", "-p", feature], project);
    Bun.write(
      join(project, ".specify", "feature.json"),
      JSON.stringify({ feature_directory: feature })
    );
    const { stdout } = mustRun(
      [".specify/scripts/bash/check-prerequisites.sh", "--json", "--paths-only"],
      project
    );
    const paths = JSON.parse(stdout) as Record<string, string>;
    expect(paths.FEATURE_SPEC).toEndWith(join(feature, "spec.md"));
    expect(paths.IMPL_PLAN).toEndWith(join(feature, "plan.md"));
  });
});
