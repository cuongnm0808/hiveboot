# GitHub Copilot adapter

## Invocation

The installer writes two thin native-format wrapper skills for the selected agent: `.github/skills/hive-artifact/SKILL.md` and `.github/skills/hive-getting-started/SKILL.md`. Each wrapper points to its canonical skill under `.hive/skills/`, its referenced contracts, and the selected project configuration root. Actual Copilot discovery and loading of this location has not been verified; do not assume the wrappers are automatically active.

Manual invocation: use a Copilot agent mode with verified workspace-file access and ask it to open the corresponding wrapper, then read the canonical [artifact](../skills/artifact/SKILL.md) (`.hive/skills/artifact/SKILL.md`) or [getting-started](../skills/getting-started/SKILL.md) (`.hive/skills/getting-started/SKILL.md`) skill, every referenced contract, and the selected project configuration. Confirm it actually read them. If access is unavailable, provide the complete relevant contents through chat or stop.

## Capabilities

Verify the selected Copilot mode and tools can read each permitted file, validate schemas, create durable checkpoints, obtain human approval, and perform the guarded writes and recovery required by the contracts. Verify actual workspace, tool, source and file permissions per action; approvals and instructions do not grant them.

## Unsupported

This adapter provides no runtime, automatic integration, cross-file atomicity, isolation, recovery, or permission enforcement. Chat instructions do not establish any of these capabilities, and tool availability varies by installation and configuration.

## Fail Closed

If any required capability, permission, guard, approval, or outcome is unknown or unverifiable, stop and ask a human or obtain a suitable verified tool. Never assume an atomic apply, replay an uncertain action, or report an uncertain write as successful. Agent conformance is evaluated separately.