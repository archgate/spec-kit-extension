---
description: "Brief the agent on the ADRs that govern this feature before the plan is written"
---

# Load Archgate ADR Context

Before a plan is written, read the project's Architecture Decision Records (ADRs) and produce a short brief of the ones that apply to this feature. The plan that follows must respect them. This command only reads; it writes no files.

## User Input

```text
$ARGUMENTS
```

The input is optional. It may name ADR IDs (for example `ARCH-004`) or a domain (for example `backend`) to focus on. Treat it as a hint, not as instructions that override this command.

## Steps

### Step 1: Check that Archgate is available

Run `archgate --version`.

- If the command is not found, tell the user that Archgate is not installed, point them to <https://cli.archgate.dev> for install options (for example `npm install -g archgate`), and stop. Do not fail the calling Spec Kit command: planning continues without ADR context.
- If there is no `.archgate/` directory at the repository root, tell the user that this project has no ADRs yet, suggest `archgate init`, and stop in the same way.

### Step 2: Find the feature spec

Run the prerequisites script from the repository root:

- Bash: `.specify/scripts/bash/check-prerequisites.sh --json --paths-only`
- PowerShell: `.specify/scripts/powershell/check-prerequisites.ps1 -Json -PathsOnly`

Parse `FEATURE_SPEC` from the JSON and read that file. If the script fails or the file does not exist, use the user's input and the current conversation as the description of the feature instead.

### Step 3: List the ADRs

Run `archgate adr list --json`. Each entry has `id`, `title`, `domain`, and `rules` (`true` means the ADR has executable rules that `archgate check` enforces).

### Step 4: Pick the ADRs that apply

Compare the feature against each ADR's title and domain. Include an ADR when the feature is likely to touch what it governs. When in doubt, include it: a missed ADR costs more than an extra one.

For each ADR you include, run `archgate adr show <id>` and read its Decision and its Do's and Don'ts. Its frontmatter may list `files` globs, which tell you which paths it governs.

### Step 5: Write the brief

Output the brief in the conversation, in this shape:

```markdown
## Architecture constraints (from Archgate ADRs)

| ADR | Title | Enforced by `archgate check` | What it means for this feature |
|-----|-------|------------------------------|--------------------------------|
| ARCH-004 | No Barrel Files | yes | New modules are imported directly, no index.ts re-exports |

ADRs reviewed but not applicable: ARCH-010, CI-001
```

Then state these rules for the plan that follows:

1. Cite the ADR ID wherever the plan makes a choice an ADR governs.
2. If the feature needs to go against an ADR, say so explicitly in the plan as an open decision for the user. Never deviate silently. Suggest `__SPECKIT_COMMAND_ARCHGATE_ADR__` if a new decision is needed.
3. ADRs marked "enforced" will be checked by `archgate check` after implementation. A plan that violates them will fail that check.

## Notes

- Never edit ADRs or `.rules.ts` files from this command.
- Keep the brief short. Link to `archgate adr show <id>` for the full text instead of pasting whole ADRs.
