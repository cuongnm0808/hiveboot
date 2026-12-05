# Ponytail GitHub Copilot skill

## Goal

Make the Ponytail coding guidance available as a repository-scoped GitHub Copilot skill in this workspace.

## Design

Add the upstream skill as `.github/skills/ponytail/SKILL.md` so Copilot workflows that support repository skills can discover it. Preserve its skill frontmatter and content, including its MIT license metadata. Add the upstream MIT `LICENSE` alongside the skill to retain the required copyright and permission notice.

This is a workspace integration only. Do not change Hive's installer, `.hive/manifest.json`, or the `.hive/` framework inventory: the new skill is not a packaged Hive resource. Do not add a separate `copilot-instructions.md` integration or plugin marketplace setup.

## Source and attribution

Use `skills/ponytail/SKILL.md` and `LICENSE` from [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail), as retrieved from commit `ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10`. Keep the license notice with the copied skill.

## Validation

- Confirm the skill file is present at the specified path and retains valid YAML frontmatter, including `name`, `description`, and `license`.
- Confirm the adjacent license file contains the upstream copyright and MIT permission notice.
- Confirm no Hive manifest or installer files are changed.
