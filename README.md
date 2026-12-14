# Archgate extension for Spec Kit

A [Spec Kit](https://github.com/github/spec-kit) extension that connects spec-driven development to your Architecture Decision Records (ADRs) through [Archgate](https://cli.archgate.dev).

- **Before planning**, it gives the agent a brief of the ADRs that govern the feature, so the plan respects them.
- **After implementing**, it runs `archgate check`. This runs each ADR's executable rules (`.rules.ts`) against the code, with no LLM involved, and the agent fixes the violations it introduced.
- **On request**, it drafts a new ADR for a decision in the plan that no ADR covers yet.

Other governance extensions check spec documents against each other. This one checks the code itself, with the same rules your CI runs.

## Requirements

- Spec Kit 1.5.0 or later
- [Archgate CLI](https://cli.archgate.dev) 0.63.0 or later, on your `PATH`
- A project with ADRs in `.archgate/adrs/` (run `archgate init` to start one)

## Install

```bash
specify extension add archgate --from https://github.com/archgate/spec-kit-extension/archive/refs/tags/v0.1.0.zip
```

For local development, from a clone of this repository:

```bash
specify extension add --dev /path/to/spec-kit-extension
```

## Commands

| Command | Runs | What it does |
|---------|------|--------------|
| `speckit.archgate.context` | Automatically, before `plan` | Lists the ADRs, picks the ones that apply to the feature, and writes a short brief of constraints for the plan |
| `speckit.archgate.check` | Automatically, after `implement` | Runs `archgate check --output json`, fixes violations in files the feature touched, and lists older ones separately |
| `speckit.archgate.adr` | When you run it | Finds decisions in `plan.md` that no ADR covers, and creates the one you pick with `archgate adr create` |

Spec Kit renders each command in the format your agent expects. In Claude Code, for example, they appear as the skills `/speckit-archgate-context`, `/speckit-archgate-check` and `/speckit-archgate-adr`.

Both hooks are mandatory (`optional: false`), so they run without asking. To turn one off, set `enabled: false` on its entry in `.specify/extensions.yml`.

If Archgate is not installed, or the project has no `.archgate/` directory, the hooks say so and let the Spec Kit command continue.

## Hooks are not a gate

Spec Kit hooks are instructions in the agent's prompt. The agent is told to run them, but nothing forces it to. Use this extension for early feedback, and keep `archgate check` in CI as the gate, for example with [`archgate/check-action`](https://github.com/archgate/check-action).

## The fix loop

`speckit.archgate.check` never makes a check pass by:

- adding an `archgate-ignore` suppression,
- editing an ADR or its rule file,
- deleting or skipping a test,

unless you ask it to. It retries a fix at most three times, then reports what is left.

## Troubleshooting

- **`archgate: command not found`**: install the CLI, for example with `npm install -g archgate`. See <https://cli.archgate.dev> for other package managers.
- **Exit code 2 from `archgate check`**: Archgate itself failed, usually because of a broken `.rules.ts` file. Run `archgate check` in a terminal to see the error.
- **The brief misses a relevant ADR**: pass its ID to the command, for example `/speckit-archgate-context ARCH-004`.

## Contributing

Issues and pull requests are welcome.

The test suite needs [Bun](https://bun.sh), the `specify` CLI and the `archgate` CLI on your `PATH`:

```bash
uv tool install specify-cli --from git+https://github.com/github/spec-kit.git
npm install -g archgate
bun install
bun run test
```

The tests check three things:

- `extension.yml` and the command files follow Spec Kit's manifest rules and the catalog's submission rules.
- `specify extension add --dev` installs the extension into a real Spec Kit project, registers both hooks and renders every command.
- Every `archgate` subcommand and flag the commands use exists, and `archgate check --output json` has the fields the check command reads.

CI runs them against the minimum versions in `extension.yml` and against the newest Spec Kit and Archgate, every week.

The tests cannot check what an agent does with the instructions. Before opening a pull request, also run each command you changed in at least one agent.

## License

[Apache-2.0](LICENSE)
