---
name: getting-started
description: Resolve project context and propose configuration, or gather project knowledge through the artifact workflow.
---

# Getting Started

## Project context and workflow configuration

For project context or workflow setup, first read `.hive/config-definitions/config.yaml`, the catalog, invariants, `.hive/workflow/configuration.yaml`, `.hive/workflow/project-phases.yaml` and the context-run section of the lifecycle. If project configuration is absent, use framework bootstrap schema and field policies without requiring a knowledge master, registry or destination to exist. Ask for the selected config root and propose independent project-owned copies of the schema, policies and workflow definition; do not directly write them. If configuration already exists, validate it and its project-owned schema, policies and references before use; preserve untouched fields and never silently repair it.

For a new project without a descriptor, the same proposal must include a project descriptor with `project.workflow` references, the required source and strategy registries and their descriptor references, plus the workflow definition, schema, policies and any required artifact configurations. Use an absent-base marker for each absent file, or the exact base of an existing file; validate the complete candidate overlay. Empty external registries are valid when none are needed. Do not write directly, invent values or rely on a pre-existing knowledge master.

When an existing artifact-only project has no `project.workflow` and a human explicitly requests workflow opt-in, bootstrap the missing workflow schema and policies from the framework. Propose independent project-owned copies and the workflow definition together with an update adding `project.workflow` references to the existing project descriptor; preserve existing fields, artifact configurations and masters. Use exact bases or absent markers and the separate review/apply workflow. Do not opt in implicitly or replace an invalid existing workflow.

Resolve each field using its permitted accessible evidence, honoring project-customized schemas and policies, source authorization, retry limits, optional omission and lifecycle resume/drift rules. Ask one focused question at a time; block missing or conflicting evidence and never invent values. A project workflow phase is distinct from an artifact phase and may have multiple artifacts, outputs, gates and acceptance. Propose all configuration changes, including schema and policy changes, through the separate configuration proposal workflow, not artifact CR/delta. Human approval binds the exact immutable snapshot and complete dependencies; apply only when verified guards, isolation, durability and recovery allow it. Otherwise stop.

Framework-provided saved clarification is shared context for the blocked field and does not require user_prompt in its sources or registry. Safely checkpoint the answer and resume that field after reassessing evidence; this gives no source grants or tool permissions and does not authorize unrelated fields.

## Project knowledge

Gather context and knowledge about the project being developed, not the framework project. Ask about one section at a time: project name and purpose, domain, technology, architecture, conventions, and constraints. Ask one focused question at a time and record safe answers as evidence. Follow the selected project's customizable schema and field policies; these sections are defaults, not mandatory fields for every project.

Before asking project-knowledge questions, inspect permitted current-workspace configuration and documentation for a plausible project name, including the selected project descriptor, README files and package metadata when available. State the source of each candidate and ask the human to confirm or correct it. If candidates conflict, present the conflict and ask which name is authoritative; do not choose one. Do not treat the Hive framework name as the target project name unless the human confirms that the framework itself is the project. If no candidate exists, ask for the project name and wait for confirmation before proceeding.

Record the confirmed name as safe context-run checkpoint data under the lifecycle path and secret rules. For every workspace with a context checkpoint to resume, the agent must validate that checkpoint separately after it is durably written. Use the local validator installed at `.hive/scripts/validate-checkpoint.cjs`; it validates a checkpoint produced by that project's Hive workflow, not a checkpoint from the Hive Boots repository. Run it with that workspace's actual root, independently derived current user scope and run ID, `--kind context`, and checkpoint path before restoring or continuing the run. Do not validate a checkpoint using another workspace's root or another run's identity:

```sh
node .hive/scripts/validate-checkpoint.cjs \
  /path/to/workspace/~temp/<user-scope>/<run-id>/checkpoint.json \
  --workspace /path/to/workspace \
  --scope <user-scope> --run-id <run-id> --kind context
```

The installer places this self-contained Node.js validator and its schemas in `.hive/`, so it can run locally without downloading the Hive Boots package. It checks checkpoint schema, identity and workspace path; it does not validate project configuration. If Node.js is unavailable or validation fails, stop and report the failure for that workspace/run. Do not restore or continue that context run, and do not claim it was validated. Shape and path validation do not prove crash durability, digest authenticity, or action replay safety.

Use the project-owned configuration inside the selected config root. The framework defaults `.hive/defaults/knowledge.schema.json` and `.hive/defaults/knowledge-fields.yaml` are starting points to copy into project-owned configuration, not references across the config root. The project may customize the schema, policies, format and master output path. Configure a phase, source registry, changes policy and other required project settings before resolving; validate them under `.hive/config-definitions/catalog.yaml` and `.hive/config-definitions/invariants.yaml`. The default field retry limit is two attempts including the initial attempt; the phase limit must be at least as large, or the project must customize the field limits. Exhaustion requires human intervention.

Follow `.hive/skills/artifact/SKILL.md`, `.hive/workflow/resolve.yaml` and `.hive/workflow/lifecycle.yaml`. Use only sources listed in each field's `resolution.sources`: the defaults use built-in `user_prompt` and `project_context`. Saved clarification is shared context for the blocked field; external sources must also be registered and have platform permission, and MCP tools require the source tool allowlist. On first bootstrap, do not depend on `project_knowledge` or the not-yet-existing master to resolve knowledge. Do not invent answers.

For missing evidence or conflicts, block the field, set `needs_human`, checkpoint and ask for clarification. Required fields stay blocked until resolved; conflicts must be resolved, never omitted. For an optional field, omit it only after the human explicitly confirms unknown or chooses omission, no conflict remains, and schema and parent constraints permit absence. Record the clarification and omission, without substituting null. Validate fields and the entire candidate before proposing changes.

Exclude secrets, credentials and unnecessary sensitive information from answers, evidence, candidates and checkpoints. Request sanitized input and stop if safe input is unavailable. Checkpoint safe progress and answers under the lifecycle's scoped `~temp/` rules. Resume the same field from a validated checkpoint, respecting config drift and retaining unaffected resolved fields; never reconstruct missing checkpoint state from conversation history.

The default master path is `master/knowledge/project.json`, subject to project configuration. If it is absent, propose a CR and delta with the explicit absent-master base. Obtain human approval and follow `.hive/workflow/publish.yaml` for revision checks, whole-candidate validation and guarded apply before creating the master. If knowledge already exists, use a new CR and delta based on its current revision; never overwrite it by rerunning onboarding. If required guards, permissions or recovery cannot be verified, stop and ask a human. Drafts and checkpoints are not the master.