# Cursor adapter

## Invocation

The installer writes two thin native-format wrapper skills for the selected agent: `.cursor/skills/hive-artifact/SKILL.md` and `.cursor/skills/hive-getting-started/SKILL.md`. Each wrapper points to its canonical skill under `.hive/skills/`, its referenced contracts, and the selected project configuration root. Actual Cursor discovery and loading of this location has not been verified; do not assume the wrappers are automatically active.

Manual invocation: open the project in Cursor with verified workspace access and ask the agent to open the corresponding wrapper, then read the canonical [artifact](../skills/artifact/SKILL.md) (`.hive/skills/artifact/SKILL.md`) or [getting-started](../skills/getting-started/SKILL.md) (`.hive/skills/getting-started/SKILL.md`) skill, every referenced contract, and the selected project configuration. Confirm the files were read. If access is unavailable, provide the complete relevant context or stop.

## Capabilities

Verify the active Cursor mode and tools can read allowed sources, validate schemas, retain durable checkpoints, receive human approval and perform the guarded writes and recovery required by the contracts. Verify source, tool and file permission for every action; instructions are not permission grants.

## Unsupported

The adapter does not provide a runtime, enforce permissions, or guarantee cross-file atomicity, isolation, or recovery. A chat rule or ordinary file editing capability alone cannot establish those guarantees.

## Fail Closed

If a needed capability, permission, guard, approval, or outcome is unknown or cannot be verified, stop and ask a human or obtain a verified tool. Never assume atomic apply or replay an uncertain action. Agent conformance is evaluated separately.