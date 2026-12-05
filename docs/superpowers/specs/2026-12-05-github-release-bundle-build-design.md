# GitHub Release Bundle Build Design

## Goal

Keep the checkpoint validator's TypeScript source as the canonical implementation
while ensuring GitHub source installs contain the matching standalone CommonJS
bundle at `.hive/scripts/validate-checkpoint.cjs`.

## Design

- Continue generating the bundle with `npm run build:checkpoint-validator`.
- Commit the generated CJS bundle alongside source changes that affect it. This
  is required because `npx github:cuongnm0808/hiveboot init` installs from the
  Git commit or tag, not from a post-build GitHub Release asset.
- Add GitHub Actions checks for pull requests and version tags. The workflow
  installs locked dependencies, builds the bundle, runs the existing typecheck
  and relevant tests, then fails if the build changed the committed bundle.
- Update the release guide to require building and committing the generated
  bundle before creating an immutable release tag.

The workflow must not push generated changes to the default branch or rewrite a
tag. A tag-triggered build verifies the tagged contents; it cannot add output to
that already-created tag.

## Failure handling

Any dependency-install, build, typecheck, test, or generated-file freshness
failure fails the workflow and blocks release checks. The workflow does not
silently regenerate or publish a different artifact.

## Validation

- Verify the build deterministically produces the committed `.cjs` bundle.
- Run the repository typecheck, test suite, and installer tests in CI.
- Verify the freshness check fails when the generated bundle is stale and passes
  when it matches the TypeScript source.
- Confirm the GitHub-based installer receives and runs the bundle from the
  selected commit/tag.

## Out of scope

- Publishing to npm.
- Downloading generated assets during installation.
- Automatically committing build output or mutating release tags.
