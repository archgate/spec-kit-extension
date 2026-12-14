// Static checks: the manifest and command files follow Spec Kit's manifest
// rules and the community catalog's submission rules.
import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, readManifest, readText } from "./helpers";

const manifest = readManifest();
const commandNames = manifest.provides.commands.map((c) => c.name);

describe("extension.yml", () => {
  test("uses schema version 1.0", () => {
    expect(manifest.schema_version).toBe("1.0");
  });

  test("id matches the catalog pattern", () => {
    expect(manifest.extension.id).toMatch(/^[a-z][a-z0-9-]*$/u);
  });

  test("version is X.Y.Z without a v prefix", () => {
    expect(manifest.extension.version).toMatch(/^\d+\.\d+\.\d+$/u);
  });

  test("description is under 200 characters", () => {
    expect(manifest.extension.description.length).toBeLessThan(200);
  });

  test("has between 2 and 5 lowercase tags", () => {
    expect(manifest.tags.length).toBeGreaterThanOrEqual(2);
    expect(manifest.tags.length).toBeLessThanOrEqual(5);
    for (const tag of manifest.tags) expect(tag).toBe(tag.toLowerCase());
  });

  test("declares archgate as a required tool", () => {
    const tool = manifest.requires.tools?.find((t) => t.name === "archgate");
    expect(tool?.required).toBe(true);
  });

  test.each(commandNames)("%s follows speckit.<id>.<command>", (name) => {
    expect(name).toMatch(
      new RegExp(`^speckit\\.${manifest.extension.id}\\.[a-z0-9-]+$`, "u")
    );
  });

  test.each(Object.entries(manifest.hooks))(
    "hook %s points to a provided command",
    (_event, hook) => {
      expect(commandNames).toContain(hook.command);
    }
  );
});

describe.each(manifest.provides.commands)("command $name", (command) => {
  const path = join(ROOT, command.file);

  test("file exists", () => {
    expect(existsSync(path)).toBe(true);
  });

  test("frontmatter description matches the manifest", () => {
    const front = readText(command.file).match(/^---\n([\s\S]*?)\n---/u);
    expect(front).not.toBeNull();
    const data = Bun.YAML.parse(front![1]) as { description?: string };
    expect(data.description).toBe(command.description);
  });

  test("passes user input through $ARGUMENTS", () => {
    expect(readText(command.file)).toContain("$ARGUMENTS");
  });

  test("checks that archgate is installed before using it", () => {
    expect(readText(command.file)).toContain("archgate --version");
  });

  test("cross-references only commands this extension provides", () => {
    const refs = readText(command.file).matchAll(/__SPECKIT_COMMAND_([A-Z0-9_]+)__/gu);
    for (const [, ref] of refs) {
      const name = `speckit.${ref.toLowerCase().replaceAll("_", ".")}`;
      expect(commandNames).toContain(name);
    }
  });
});

describe("repository files the catalog requires", () => {
  test.each(["README.md", "LICENSE", "CHANGELOG.md"])("%s exists", (file) => {
    expect(existsSync(join(ROOT, file))).toBe(true);
  });

  test("CHANGELOG has an entry for the manifest version", () => {
    expect(readText("CHANGELOG.md")).toContain(`## ${manifest.extension.version}`);
  });

  test("README install command uses the manifest version", () => {
    expect(readText("README.md")).toContain(
      `archive/refs/tags/v${manifest.extension.version}.zip`
    );
  });
});
