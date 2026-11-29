# GitHub Copilot adapter

## Invocation

Open the project workspace in VS Code and use Copilot Chat in an agent mode that can read workspace files. Manual invocation: explicitly ask the agent to read [artifact](../skills/artifact/SKILL.md) (`.hive/skills/artifact/SKILL.md`) for artifact work or [getting-started](../skills/getting-started/SKILL.md) (`.hive/skills/getting-started/SKILL.md`) for onboarding and follow the referenced contracts. Attach the selected file as chat context if needed; ask the agent to read the other files it references. Confirm it actually read them. If workspace-file access is unavailable, supply the relevant contents through chat and verify that the agent has all required context, or stop.

The native repository loading mechanisms include `.github/copilot-instructions.md` and applicable `AGENTS.md` files; this adapter does not create or install them. This is an explicit chat instruction, not a claim that `.hive/skills/` is automatically discovered or that slash commands are installed.

## Capabilities

Verify the selected Copilot mode and tools can read each permitted file, validate schemas, create durable checkpoints, obtain human approval, and perform the guarded writes and recovery required by the contracts. Verify actual workspace, tool, source and file permissions per action; approvals and instructions do not grant them.

## Unsupported

This adapter provides no runtime, automatic integration, cross-file atomicity, isolation, recovery, or permission enforcement. Chat instructions do not establish any of these capabilities, and tool availability varies by installation and configuration.

## Fail Closed

If any required capability, permission, guard, approval, or outcome is unknown or unverifiable, stop and ask a human or obtain a suitable verified tool. Never assume an atomic apply, replay an uncertain action, or report an uncertain write as successful. Agent conformance is evaluated separately.