# Cursor adapter

## Invocation

Open the project in Cursor and use its agent chat with workspace access. Manual invocation: ask the agent to read [artifact](../skills/artifact/SKILL.md) (`.hive/skills/artifact/SKILL.md`) for artifact work or [getting-started](../skills/getting-started/SKILL.md) (`.hive/skills/getting-started/SKILL.md`) for onboarding, then follow the referenced contracts. Add the chosen file to chat context if needed and confirm the agent read the referenced contracts. If file access is unavailable, supply complete relevant context in chat or stop.

The native loading mechanisms include `.cursor/rules` rule files and applicable `AGENTS.md` files; this adapter does not create or install them. This uses an explicit chat request; no native wrapper, slash command, or automatic discovery of `.hive/skills/` is installed by this adapter.

## Capabilities

Verify the active Cursor mode and tools can read allowed sources, validate schemas, retain durable checkpoints, receive human approval and perform the guarded writes and recovery required by the contracts. Verify source, tool and file permission for every action; instructions are not permission grants.

## Unsupported

The adapter does not provide a runtime, enforce permissions, or guarantee cross-file atomicity, isolation, or recovery. A chat rule or ordinary file editing capability alone cannot establish those guarantees.

## Fail Closed

If a needed capability, permission, guard, approval, or outcome is unknown or cannot be verified, stop and ask a human or obtain a verified tool. Never assume atomic apply or replay an uncertain action. Agent conformance is evaluated separately.