# Checkpoint Validator Design

## Goal

Add a TypeScript command-line tool that checks whether a Hive checkpoint can be
safely considered for resume. It validates both the checkpoint data shape and
its placement inside the current user's scoped temporary directory.

## Interface and behavior

The validator lives in `scripts/validate-checkpoint.ts` and is available to
installed projects through the package command `hive-boots validate-checkpoint`.
It accepts a checkpoint file path plus `--scope`, `--run-id`, `--kind`
(`artifact` or `context`), and `--workspace` (defaulting to the current
working directory). The kind selects the canonical Hive schema:
`checkpoint.schema.json` or `context-checkpoint.schema.json`.

The tool parses JSON, validates it against the selected schema using the
repository's existing AJV 2020 dependency, and requires the payload's
`user_scope` and `run_id` to match the independently supplied CLI values. It
verifies that the checkpoint is contained in the workspace's literal
`~temp/<scope>/<run-id>/` directory after path and symlink resolution. Scope
and run ID must be safe path segments; traversal and boundary escapes are
rejected.

Package the TypeScript validator and its `tsx` runner with the npm CLI so
installed projects can invoke it through the existing `npx github:...` package
workflow. Keep `tsx` available at runtime and keep the direct TypeScript
command for repository development.

Validation is read-only. Success prints a concise result and exits zero.
Invalid JSON, schema errors, identity mismatches, missing paths, and unsafe
paths produce a diagnostic and nonzero exit status; the tool never repairs,
creates, or rewrites checkpoint data.

## Getting-started flow

Before asking project-knowledge questions, inspect permitted current-workspace
configuration and documentation for a plausible project name. If a candidate
exists, present it and ask the human to confirm or correct it. Do not treat
the Hive framework name as the target project name unless the human confirms
that the framework itself is the project. If no candidate exists, ask for the
project name before proceeding. Save the confirmed name as safe context-run
checkpoint data under the lifecycle path rules.

After confirming the project name and durably recording the context checkpoint,
run the packaged validator with `--kind context`, the independently selected
scope and run ID, the workspace root, and the checkpoint path before restoring
or continuing that context run. If the validator command is unavailable or
validation fails, stop and report the failure; do not claim the checkpoint is
validated or resume from it.

## Tests and documentation

Add focused Node.js tests using the repository's existing `node:test` setup
for valid artifact and context checkpoints, invalid shape and identity,
mismatched expected scope/run ID, traversal, and symlink escape. Include the
TypeScript script in the project typecheck and document running it with the
existing `tsx` development dependency in `README.vi.md`.
Tests also reject scope/run directory symlinks that alias another identity,
even when the alias target remains inside `~temp`.
Add package-command coverage to prove `hive-boots validate-checkpoint`
forwards arguments to the TypeScript validator. Update `README.vi.md` to show
the packaged invocation and describe project-name confirmation before
checkpoint validation in getting-started.

## Boundaries

This tool checks checkpoint shape, identity, and scoped filesystem placement.
It does not establish crash durability, verify the checkpoint's integrity
digest against an independently trusted value, decide whether an action is
safe to replay, inspect recovery lineage, or prove that a platform can resume
the run. Those remain runtime and human-review responsibilities.
