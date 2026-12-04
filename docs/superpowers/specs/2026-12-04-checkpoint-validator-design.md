# Checkpoint Validator Design

## Goal

Add a Python command-line tool that checks whether a Hive checkpoint can be
safely considered for resume. It validates both the checkpoint data shape and
its placement inside the current user's scoped temporary directory.

## Interface and behavior

Add `scripts/validate_checkpoint.py`. It accepts a checkpoint file path plus
`--scope`, `--run-id`, `--kind` (`artifact` or `context`), and `--workspace`
(defaulting to the current working directory). The kind selects the canonical
Hive schema: `checkpoint.schema.json` or `context-checkpoint.schema.json`.

The tool parses JSON, validates it against the selected schema using Python's
`jsonschema` package, and requires the payload's `user_scope` and `run_id` to
match the independently supplied CLI values. It verifies that the checkpoint
is contained in the workspace's literal
`~temp/<scope>/<run-id>/` directory after path and symlink resolution. Scope
and run ID must be safe path segments; traversal and boundary escapes are
rejected.

Validation is read-only. Success prints a concise result and exits zero.
Invalid JSON, schema errors, identity mismatches, missing paths, and unsafe
paths produce a diagnostic and nonzero exit status; the tool never repairs,
creates, or rewrites checkpoint data.

## Tests and documentation

Add focused Python tests for valid artifact and context checkpoints, invalid
shape and identity, mismatched expected scope/run ID, traversal, and symlink
escape. Document the command and Python dependency setup in `README.vi.md`.

## Boundaries

This tool checks checkpoint shape, identity, and scoped filesystem placement.
It does not establish crash durability, verify the checkpoint's integrity
digest against an independently trusted value, decide whether an action is
safe to replay, inspect recovery lineage, or prove that a platform can resume
the run. Those remain runtime and human-review responsibilities.
