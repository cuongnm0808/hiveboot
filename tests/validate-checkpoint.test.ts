import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CheckpointValidationError, validateCheckpoint } from '../scripts/validate-checkpoint';

const root = path.resolve(__dirname, '..');
const digest = 'a'.repeat(64);

function artifactCheckpoint() {
  return {
    run_id: 'run-1',
    user_scope: 'alice',
    phase_id: 'requirements',
    artifact_id: 'requirement',
    run_state: 'running',
    field_states: { '/summary': 'resolved' },
    omitted_field_paths: [],
    field_path: '/summary',
    current_action: 'validate_field',
    action_state: 'completed',
    action_result_references: [],
    retry_count: 0,
    evidence_references: [],
    clarification: null,
    original_prompt: 'Update summary',
    shared_context: {},
    config_fingerprint: 'config-1',
    schema_contribution_fingerprints: {},
    policy_fingerprints: {},
    base_revision: 'revision-1',
    resolved_values: { '/summary': 'Updated' },
    dependencies: {},
    validator_results: {},
    output_target: 'master/requirements.json',
    integrity: { algorithm: 'sha256', digest },
  };
}

function contextCheckpoint() {
  return {
    run_id: 'run-1',
    user_scope: 'alice',
    config_root: 'config',
    workflow_context: 'setup',
    run_state: 'running',
    field_states: { '/project': 'in_progress' },
    omitted_field_paths: [],
    field_path: '/project',
    current_action: 'resolve_project',
    action_state: 'not_started',
    action_result_references: [],
    retry_count: 0,
    evidence_references: [],
    clarification: null,
    original_prompt: 'Set up the project',
    shared_context: {},
    config_fingerprint: 'config-1',
    schema_contribution_fingerprints: {},
    policy_fingerprints: {},
    target_bases: [{ path: 'workflow.yaml', base: { kind: 'absent' } }],
    resolved_values: {},
    dependencies: {},
    validator_results: {},
    proposal_id: null,
    integrity: { algorithm: 'sha256', digest },
  };
}

function createWorkspace(t: test.TestContext) {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-checkpoint-'));
  const runDirectory = path.join(workspace, '~temp', 'alice', 'run-1');
  fs.mkdirSync(runDirectory, { recursive: true });
  t.after(() => fs.rmSync(workspace, { recursive: true, force: true }));
  return {
    workspace,
    runDirectory,
    checkpointPath: path.join(runDirectory, 'checkpoint.json'),
  };
}

function writeCheckpoint(checkpointPath: string, value: unknown): void {
  fs.writeFileSync(checkpointPath, JSON.stringify(value));
}

function validate(checkpointPath: string, workspace: string, kind: 'artifact' | 'context' = 'artifact'): void {
  validateCheckpoint({
    checkpointPath,
    workspace,
    scope: 'alice',
    runId: 'run-1',
    kind,
  });
}

test('validates artifact and context checkpoints with their canonical schemas', t => {
  const { workspace, checkpointPath } = createWorkspace(t);
  writeCheckpoint(checkpointPath, artifactCheckpoint());
  assert.doesNotThrow(() => validate(checkpointPath, workspace));

  writeCheckpoint(checkpointPath, contextCheckpoint());
  assert.doesNotThrow(() => validate(checkpointPath, workspace, 'context'));
});

test('rejects a checkpoint missing required schema fields', t => {
  const { workspace, checkpointPath } = createWorkspace(t);
  const invalid = artifactCheckpoint();
  delete (invalid as Partial<typeof invalid>).artifact_id;
  writeCheckpoint(checkpointPath, invalid);

  assert.throws(() => validate(checkpointPath, workspace), CheckpointValidationError);
});

test('rejects payload identity that differs from the expected scope and run ID', t => {
  const { workspace, checkpointPath } = createWorkspace(t);
  writeCheckpoint(checkpointPath, { ...artifactCheckpoint(), user_scope: 'bob' });
  assert.throws(() => validate(checkpointPath, workspace), CheckpointValidationError);

  writeCheckpoint(checkpointPath, { ...artifactCheckpoint(), run_id: 'run-2' });
  assert.throws(() => validate(checkpointPath, workspace), CheckpointValidationError);
});

test('rejects unsafe scope and run ID path segments', t => {
  const { workspace, checkpointPath } = createWorkspace(t);
  writeCheckpoint(checkpointPath, artifactCheckpoint());
  for (const unsafeSegment of ['..', '/', '\\']) {
    assert.throws(() => validateCheckpoint({
      checkpointPath,
      workspace,
      scope: unsafeSegment,
      runId: 'run-1',
      kind: 'artifact',
    }), CheckpointValidationError);
    assert.throws(() => validateCheckpoint({
      checkpointPath,
      workspace,
      scope: 'alice',
      runId: unsafeSegment,
      kind: 'artifact',
    }), CheckpointValidationError);
  }
});

test('rejects a checkpoint outside the expected run directory', t => {
  const { workspace, checkpointPath } = createWorkspace(t);
  const outsidePath = path.join(workspace, 'checkpoint.json');
  writeCheckpoint(outsidePath, artifactCheckpoint());

  assert.throws(() => validate(outsidePath, workspace), CheckpointValidationError);
  assert.equal(fs.existsSync(checkpointPath), false);
});

test('rejects malformed JSON', t => {
  const { workspace, checkpointPath } = createWorkspace(t);
  fs.writeFileSync(checkpointPath, '{"run_id":');

  assert.throws(() => validate(checkpointPath, workspace), CheckpointValidationError);
});

test('rejects a symlink resolving outside the workspace', t => {
  const { workspace, runDirectory } = createWorkspace(t);
  const outsideDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-checkpoint-outside-'));
  t.after(() => fs.rmSync(outsideDirectory, { recursive: true, force: true }));
  const outsidePath = path.join(outsideDirectory, 'checkpoint.json');
  const symlinkPath = path.join(runDirectory, 'checkpoint.json');
  writeCheckpoint(outsidePath, artifactCheckpoint());

  try {
    fs.symlinkSync(outsidePath, symlinkPath);
  } catch {
    t.skip('symlink creation is not available');
    return;
  }

  assert.throws(() => validate(symlinkPath, workspace), CheckpointValidationError);
});

test('rejects a user-scope symlink that aliases another scope inside ~temp', t => {
  const { workspace } = createWorkspace(t);
  const tempRoot = path.join(workspace, '~temp');
  const aliceScope = path.join(tempRoot, 'alice');
  const bobScope = path.join(tempRoot, 'bob');
  const bobRunDirectory = path.join(bobScope, 'run-1');
  fs.rmSync(aliceScope, { recursive: true, force: true });
  fs.mkdirSync(bobRunDirectory, { recursive: true });
  const aliasedCheckpointPath = path.join(aliceScope, 'run-1', 'checkpoint.json');
  writeCheckpoint(path.join(bobRunDirectory, 'checkpoint.json'), artifactCheckpoint());

  try {
    fs.symlinkSync(bobScope, aliceScope, 'dir');
  } catch {
    t.skip('symlink creation is not available');
    return;
  }

  assert.throws(
    () => validate(aliasedCheckpointPath, workspace),
    CheckpointValidationError,
  );
});

test('CLI reports success for a valid checkpoint and failure for an identity mismatch', t => {
  const { workspace, checkpointPath } = createWorkspace(t);
  writeCheckpoint(checkpointPath, artifactCheckpoint());
  const scriptPath = path.join(root, 'scripts', 'validate-checkpoint.ts');
  const tsxImport = 'tsx';

  const valid = spawnSync(process.execPath, [
    '--import', tsxImport, scriptPath,
    '--workspace', workspace,
    '--scope', 'alice',
    '--run-id', 'run-1',
    '--kind', 'artifact',
    checkpointPath,
  ], { cwd: root, encoding: 'utf8' });
  assert.equal(valid.status, 0, valid.stderr);
  assert.match(valid.stdout, /valid/i);

  const invalid = spawnSync(process.execPath, [
    '--import', tsxImport, scriptPath,
    '--workspace', workspace,
    '--scope', 'alice',
    '--run-id', 'run-2',
    '--kind', 'artifact',
    checkpointPath,
  ], { cwd: root, encoding: 'utf8' });
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /run|identity/i);
});
