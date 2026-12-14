import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

export const ROOT = resolve(import.meta.dir, "..");
export const FIXTURE = join(ROOT, "tests", "fixtures", "archgate-project");

export interface Manifest {
  schema_version: string;
  extension: {
    id: string;
    name: string;
    version: string;
    description: string;
    repository: string;
    license: string;
  };
  requires: {
    speckit_version: string;
    tools?: { name: string; version?: string; required?: boolean }[];
  };
  provides: { commands: { name: string; file: string; description: string }[] };
  hooks: Record<string, { command: string; optional?: boolean }>;
  tags: string[];
}

export function readManifest(): Manifest {
  return Bun.YAML.parse(
    readFileSync(join(ROOT, "extension.yml"), "utf8")
  ) as Manifest;
}

export function readText(path: string): string {
  return readFileSync(join(ROOT, path), "utf8");
}

export interface RunResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export function run(cmd: string[], cwd: string): RunResult {
  const proc = Bun.spawnSync(cmd, {
    cwd,
    env: { ...Bun.env, NO_COLOR: "1", COLUMNS: "200" },
  });
  return {
    exitCode: proc.exitCode ?? -1,
    stdout: proc.stdout.toString(),
    stderr: proc.stderr.toString(),
  };
}

export function mustRun(cmd: string[], cwd: string): RunResult {
  const result = run(cmd, cwd);
  if (result.exitCode !== 0) {
    throw new Error(
      `${cmd.join(" ")} exited ${result.exitCode}\n${result.stdout}\n${result.stderr}`
    );
  }
  return result;
}

export function tempDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), `${prefix}-`));
}

/** Copy the fixture Archgate project into a fresh git repository. */
export function makeArchgateProject(): string {
  const dir = tempDir("archgate-project");
  cpSync(FIXTURE, dir, { recursive: true });
  mustRun(["git", "init", "-q"], dir);
  mustRun(["git", "add", "-A"], dir);
  return dir;
}

/** Every `archgate ...` invocation written in a command file. */
export function archgateInvocations(markdown: string): string[] {
  const found = new Set<string>();
  for (const match of markdown.matchAll(/archgate(?: [a-z-]+)+(?: [^`\n]*)?/gu)) {
    found.add(match[0].trim());
  }
  return [...found];
}
