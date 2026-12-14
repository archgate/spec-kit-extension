---
id: GEN-001
title: No TODO comments in source
domain: general
rules: true
files: ["src/**/*.ts"]
---

# No TODO comments in source

## Context

Test fixture for the Archgate Spec Kit extension.

## Decision

Source files must not contain TODO comments.

## Do's and Don'ts

- Do open an issue instead of leaving a TODO.
- Don't commit `TODO` comments under `src/`.

## Consequences

The check fails when a TODO is present.

## Compliance

Enforced by `GEN-001-no-todo-comments.rules.ts`.

## References

None.
