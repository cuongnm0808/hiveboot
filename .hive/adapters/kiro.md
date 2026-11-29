# Kiro adapter

## Invocation

Open the project in Kiro and use its agent chat with workspace access. Manual invocation: explicitly ask the agent to read [artifact](../skills/artifact/SKILL.md) (`.hive/skills/artifact/SKILL.md`) for artifact work or [getting-started](../skills/getting-started/SKILL.md) (`.hive/skills/getting-started/SKILL.md`) for onboarding, then follow their referenced contracts. Provide the file as context if needed and confirm all required contracts were read. If access is unavailable, provide complete relevant context in chat or stop.

The native loading mechanism is `.kiro/steering` steering files; this adapter does not create or install them. This is a manual chat request, not a claim that native skill wrappers exist or that `.hive/skills/` is automatically discovered.

## Capabilities

Verify the active Kiro environment and tools can access permitted sources, validate schemas, persist durable checkpoints, receive human approval, and carry out the guarded writes and recovery required by the contracts. Verify source, tool and file permission at each action; configuration does not grant it.

## Unsupported

This adapter is not an integration runtime and does not provide permission enforcement, cross-file atomicity, isolation, or crash recovery. Instructions alone cannot guarantee any of these capabilities.

## Fail Closed

If a capability, permission, guard, approval, or outcome is unknown or unverifiable, stop and ask a human or obtain a verified tool. Never assume atomic apply or blindly replay an uncertain action. Agent conformance is evaluated separately.