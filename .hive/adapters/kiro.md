# Kiro adapter

## Invocation

The installer writes two thin native-format wrapper skills for the selected agent: `.kiro/skills/hive-artifact/SKILL.md` and `.kiro/skills/hive-getting-started/SKILL.md`. Each wrapper points to its canonical skill under `.hive/skills/`, its referenced contracts, and the selected project configuration root. Actual Kiro discovery and loading of this location has not been verified; do not assume the wrappers are automatically active.

Manual invocation: open the project in Kiro with verified workspace access and ask the agent to open the corresponding wrapper, then read the canonical [artifact](../skills/artifact/SKILL.md) (`.hive/skills/artifact/SKILL.md`) or [getting-started](../skills/getting-started/SKILL.md) (`.hive/skills/getting-started/SKILL.md`) skill, every referenced contract, and the selected project configuration. Confirm the files were read. If access is unavailable, provide the complete relevant context in chat or stop.

## Capabilities

Verify the active Kiro environment and tools can access permitted sources, validate schemas, persist durable checkpoints, receive human approval, and carry out the guarded writes and recovery required by the contracts. Verify source, tool and file permission at each action; configuration does not grant it.

## Unsupported

This adapter is not an integration runtime and does not provide permission enforcement, cross-file atomicity, isolation, or crash recovery. Instructions alone cannot guarantee any of these capabilities.

## Fail Closed

If a capability, permission, guard, approval, or outcome is unknown or unverifiable, stop and ask a human or obtain a verified tool. Never assume atomic apply or blindly replay an uncertain action. Agent conformance is evaluated separately.