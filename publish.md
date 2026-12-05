# Publish Hive Boots

This guide covers contributing changes to the Hive Boots Git repository and
publishing a source release through GitHub. It does not cover publishing to
npm.

## Contribute and push changes to Git

1. **Start from the repository's current default branch.** Check for existing
   changes before switching branches so you do not disrupt local work:

   ```sh
   git status
   git fetch origin
   git switch <default-branch>
   git pull --ff-only origin <default-branch>
   git switch -c <your-branch>
   ```

   Replace the placeholders with the configured default branch and a
   descriptive name for your new branch. If the branch already exists, switch
   to it instead of creating it again.

2. **Install dependencies and run the checks** from the repository root:

   ```sh
   npm ci
   npm test
   npm run test:installer
   ```

   `npm test` runs the TypeScript typecheck and TypeScript tests.
   `npm run test:installer` runs the installer tests. Resolve any failures
   before requesting review.

3. **Review and commit only the intended changes.** Inspect the diff, check
   whitespace, and ensure credentials, tokens, local configuration, and other
   secrets are not included:

   ```sh
   git status
   git diff
   git add <files-to-include>
   git diff --cached --check
   git diff --cached
   git commit -m "type: describe the change"
   ```

   Stage specific files instead of using `git add .`, especially when the
   working tree contains unrelated changes.

4. **Push your branch and open a pull request:**

   ```sh
   git push -u origin <your-branch>
   ```

   Open a pull request targeting the repository's default branch, with a
   summary of the changes and test results. Address review feedback and wait
   for the approvals and checks required by repository policy before merging.
   Do not push directly to the default branch unless the policy allows it.

## Publish a source release on GitHub

Create a release only from changes that have been merged and approved for
release. Follow the versioning, approval, and release policies established by
the repository maintainers.

1. **Prepare the release commit.** Confirm the intended commit is on the
   default branch and the working tree is clean. Use `git status --short` to
   check; do not continue if it lists changes. Run the checks above. If the
   release includes a package version change, update `package.json` and
   `package-lock.json` together, and set `frameworkVersion` in
   `.hive/manifest.json` to the same version. Keep those versions consistent
   with the release tag. For example, `npm version X.Y.Z
   --no-git-tag-version` updates the package files; update the manifest in the
   same reviewed change.

2. **Create and push an annotated tag** for the approved release commit. Use
   the version format required by the maintainers; for example, if the approved
   version is `X.Y.Z`:

   ```sh
   git switch <default-branch>
   git pull --ff-only origin <default-branch>
   git status --short
   git tag --list vX.Y.Z
   git tag -a vX.Y.Z -m "Hive Boots vX.Y.Z"
   git push origin vX.Y.Z
   ```

   Continue only if the working tree is clean and the tag-list command returns
   no existing tag. Do not move or reuse a published tag; contact a maintainer
   if a release needs correction.

3. **Create the GitHub Release.** On the repository's GitHub page, open
   **Releases**, choose **Draft a new release**, select the tag you just pushed,
   add release notes describing the changes, and review the tag and notes
   before publishing.

4. **Verify the release.** Confirm the GitHub Release points to the intended
   tag and commit, and that the release page is visible to its intended
   audience.

## Notes

- The project README documents the GitHub-based installer command:
  `npx github:cuongnm0808/hiveboot init`.
- `package.json` currently sets `"private": true`. This guide therefore covers
  publishing source through GitHub Releases, not running `npm publish`.
- Do not include secrets in commits, tags, release notes, or release assets.
