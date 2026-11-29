# Hive artifact framework

Hive is a set of declarative agent contracts, not an executable runtime. Start with the [catalog](config-definitions/catalog.yaml), [invariants](config-definitions/invariants.yaml), and [artifact skill](skills/artifact/SKILL.md). The [Vietnamese guide](readme-vi.md) covers the same workflow.

## Installation and setup

Place `.hive/` in your project workspace and create a project-owned `.hive-config/`. The [example configuration](../.hive-config/project.yaml) and its phases are starting points, not required business schemas. Copy the example configuration only into a new location or merge it deliberately; do not overwrite existing project configuration. Select an adapter for [GitHub Copilot](adapters/github-copilot.md), [Claude](adapters/claude.md), [Cursor](adapters/cursor.md), or [Kiro](adapters/kiro.md); follow its manual invocation steps and verify access. The canonical `artifact` and `getting-started` skills live under `.hive/skills/`; their directory is not automatically installed as a platform skill.

To enable knowledge onboarding in a new project, copy [knowledge.schema.json](defaults/knowledge.schema.json) to `.hive-config/schema/knowledge.schema.json` and [knowledge-fields.yaml](defaults/knowledge-fields.yaml) to `.hive-config/fields/knowledge.yaml`. Create parent directories as needed; do not overwrite project edits. These must be independent editable copies, not links to framework defaults. Configure the [knowledge phase](../.hive-config/phases/knowledge.yaml), its delta policy and template, and the project registries before use.

## Project configuration

In [project.yaml](../.hive-config/project.yaml), `config_root` selects the project-owned configuration; `sources` points to `sources.yaml` and `strategies` to `strategies.yaml`. Customize `master_boundary`, `changes_boundary`, and `render_boundary` and the phase `master.output_path`, `changes.cr_output_path`, `changes.delta_output_path`, and `render.output_path` together. Boundaries must be distinct and non-nested after path and symlink resolution; `~temp/` remains inside the workspace. External output requires explicit `allow_external_output`, a matching external boundary and platform permission. Validate safe paths, unique targets, extensions and only the permitted `artifact_slug`, `cr_id`, and `delta_id` placeholders as specified in the catalog.

The project owns the JSON Schema under its config root: it defines requiredness, types and structure for either a JSON or YAML master. The example [requirements phase](../.hive-config/phases/requirements.yaml) uses YAML; knowledge uses JSON. In `master.fields`, each `config` references a policy file; without `path` it loads all its policies in file order, while `path` selects one matching `schema_path`. Each field's `resolution.sources` is ordered and its `resolution.steps` contains ordered `instruction` or `strategy` actions. Configure bounded `max_attempts`, including the initial attempt, and validate field and phase limits.

Register external sources in [sources.yaml](../.hive-config/sources.yaml), and strategies in [strategies.yaml](../.hive-config/strategies.yaml). The example registers `project_knowledge` read-only and `lookup_project_knowledge` via `framework_ref`; a field must separately allow the source and reference the strategy. Built-in `user_prompt` and `project_context` must also be field-allowed. MCP access additionally needs the source's `tool_allowlist` and actual platform permission. Registration never grants access; never put credentials or secrets in configuration, evidence, prompts, outputs or checkpoints.

## Onboarding and resolution

Invoke [getting-started](skills/getting-started/SKILL.md) to gather knowledge one section and focused question at a time. First bootstrap must not depend on the absent knowledge master. Resolve from allowed sources, validate each field, and record safe evidence. Missing or conflicting evidence blocks the field and sets `needs_human`; ask for clarification, never invent a value. A schema-optional field may be omitted only after human confirmation, no unresolved conflict and schema validation. Required fields and conflicts cannot be skipped.

Persist safe progress under `~temp/<user-scope>/<run-id>/` only with verified durable checkpoint and recovery capabilities. Resume from the validated checkpoint in the same user scope and field, preserving unaffected resolved fields; ask the human to choose among matching runs. Check config and schema drift, block affected fields for review, and do not reconstruct missing state from chat or replay an uncertain action. The [lifecycle contract](workflow/lifecycle.yaml) defines the details.

## Review, apply and recovery

`master/` holds the sole current authoritative JSON or YAML state; `changes/` holds change requests (CRs) and deltas, and `generated/` holds derived Markdown. A draft or delta is not a master. For first creation use the explicit absent-master base; updates use the current revision. Onboarding existing knowledge proposes a new CR/delta, never overwrites it directly.

Present the immutable delta snapshot to an authorized human for approval. Recheck approval, bases and all validation dependencies; validate the entire candidate including schema, references and cross-field rules. Conflicts or changed bases stop the apply and require a new delta and approval. Before writing, verify permissions, isolation, guarded atomic apply or full recovery, durable operation records and safe CR updates as required by [publish](workflow/publish.yaml). If any capability is unknown, stop and ask a human or obtain a suitable verified tool. On failed or interrupted apply, inspect durable evidence and reconcile the actual outcome under the required guards; never claim success or blindly reapply an uncertain write.

Build Markdown only on request from the current validated master and configured template, not from a draft. Ignore `/generated/` and `/~temp/` in the project's ignore configuration; refuse tracked Markdown or uncertain tracking and do not alter the Git index automatically. Apply does not automatically build or clean up. After verified apply, optionally record stable provenance outside master in `changes/provenance.json`; it maps each master path to artifact identity, resulting revision, applied CR/delta, digest and operation. Cleanup is only on request or under an explicit policy, with verified isolation: retain incomplete CR phases, unapplied deltas, and CRs referenced by a master provenance record. Never infer eligibility from master text or a missing record. Delete only eligible changes and leave master unchanged. Hive never automatically makes a Git commit.

## Tests and limitations

From the project root, install the Node.js dependencies and run:

```sh
npm install
npm test
```

The runtime and tests are TypeScript; `npm run typecheck` runs `tsc --noEmit`, and `npm test` runs both test files through `tsx`.

These tests check declarative files, local links and the Node runtime, not actual agent behavior, tool permissions or atomicity. Agent conformance is a separate Task 7 activity; unavailable capabilities remain unverified.