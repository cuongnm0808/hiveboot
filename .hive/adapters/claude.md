# Claude adapter

## Invocation

Open the project in Claude Code and use its interactive prompt with workspace access. Manual invocation: ask Claude to read [artifact](../skills/artifact/SKILL.md) (`.hive/skills/artifact/SKILL.md`) for artifact work or [getting-started](../skills/getting-started/SKILL.md) (`.hive/skills/getting-started/SKILL.md`) for onboarding, then follow the referenced contracts. Confirm the selected file and its referenced contracts were read. If access is unavailable, provide the relevant contents in the prompt and verify complete context, or stop.

The native project loading mechanism is `CLAUDE.md`; this adapter does not create or install that file. These remain explicit file-reading instructions, not native skill wrappers or an assertion that Claude discovers `.hive/skills/` automatically.

## Capabilities

Verify the active Claude environment has authorized file and tool access, schema validation, durable checkpoints, human approval, and the guarded write and recovery capabilities required by the contracts. Verify source, tool and file permission for each operation; the prompt does not grant access.

## Unsupported

This adapter supplies no integration runtime, permission enforcement, cross-file atomicity, isolation, or crash recovery. Do not infer these from Claude instructions or the availability of a file-editing tool.

## Fail Closed

When a required capability, permission, guard, approval, or write outcome is unknown, stop and ask a human or use a suitable verified tool. Never assume atomic apply or blindly repeat an uncertain action. Agent conformance is evaluated separately.