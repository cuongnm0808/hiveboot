import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  canonicalJsonBytes,
  sha256Hex,
  contentRevision,
  applyJsonPointer,
  applyCandidate,
  freezeApprovedDelta,
  verifyApprovedDelta,
  RevisionConflict,
  UnknownApproval,
  OperationUncertain,
  recordOperationState,
  loadOperationState,
  guardOperationReapply,
  RevisionRegistry,
  MasterProvenanceRegistry,
  canCleanupCr,
  guardedWrite,
} from '../.hive/runtime/index';

import {
  resolveLocalRef,
  instancePointerToSchemaPointer,
  instancePointerOverlaps,
} from '../.hive/runtime/resolver';

test('canonical JSON and SHA-256', () => {
  const value = { z: 1, a: { b: 'x' } };
  assert.deepEqual(canonicalJsonBytes(value), Buffer.from('{"a":{"b":"x"},"z":1}', 'utf8'));
  const crypto = require('node:crypto');
  assert.equal(sha256Hex(value), crypto.createHash('sha256').update('{"a":{"b":"x"},"z":1}', 'utf8').digest('hex'));
});

test('strict JSON Pointer add, replace, and remove', () => {
  const doc = { items: ['a', 'b'] };
  let result = applyJsonPointer(doc, '/items/1', 'replace', 'c');
  assert.deepEqual(result, { items: ['a', 'c'] });
  assert.deepEqual(doc, { items: ['a', 'b'] });

  result = applyJsonPointer(result, '/items/-', 'add', 'd');
  assert.deepEqual(result, { items: ['a', 'c', 'd'] });
  result = applyJsonPointer(result, '/items/0', 'remove');
  assert.deepEqual(result, { items: ['c', 'd'] });

  assert.deepEqual(applyJsonPointer({}, '', 'add', { new: true }), { new: true });
  assert.throws(() => applyJsonPointer({}, 'items', 'add', 1), Error);
  assert.throws(() => applyJsonPointer({}, '/bad~2escape', 'add', 1), Error);
  assert.throws(() => applyJsonPointer({}, '', 'remove'), Error);
  assert.throws(() => applyJsonPointer({}, '/missing', 'replace', 1), Error);
});

test('candidate operations apply sequentially without mutating base', () => {
  const base = { items: [], meta: { count: 0 } };
  const candidate = { targets: [
    { path: '/items/-', op: 'add', value: { id: 1 } },
    { path: '/meta/count', op: 'replace', value: 1 },
  ] };
  assert.deepEqual(applyCandidate(base, candidate), {
    items: [{ id: 1 }], meta: { count: 1 },
  });
  assert.deepEqual(base, { items: [], meta: { count: 0 } });
});

test('approved delta freeze, digest, and stale base', () => {
  const registryDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-runtime-'));
  const registry = new RevisionRegistry(path.join(registryDir, 'revisions.json'));
  const delta = {
    master: 'master.json', base_revision: 'rev-1',
    targets: [{ path: '/a', op: 'replace', value: 2 }],
  };
  registry.set('master.json', 'rev-1');
  const approval = freezeApprovedDelta('approval-1', delta);
  assert.equal(approval.digest, sha256Hex(delta));
  assert.equal(verifyApprovedDelta('approval-1', approval, delta, { registry }), true);

  const changed = structuredClone(delta);
  changed.targets[0].value = 3;
  assert.throws(() => verifyApprovedDelta('approval-1', approval, changed), Error);
  assert.throws(() => verifyApprovedDelta('missing', approval, delta), UnknownApproval);

  registry.set('master.json', 'rev-2');
  assert.throws(() => verifyApprovedDelta('approval-1', approval, delta, { registry }), RevisionConflict);
});

test('revision, provenance, cleanup, and uncertain operation state', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-state-'));
  const revisionsPath = path.join(dir, 'revisions.json');
  const revisions = new RevisionRegistry(revisionsPath);
  revisions.set('master.json', 'rev-1');
  assert.equal(new RevisionRegistry(revisionsPath).get('master.json'), 'rev-1');

  const provenance = new MasterProvenanceRegistry(path.join(dir, 'changes', 'provenance.json'));
  const record = provenance.recordApply({
    masterPath: 'master/knowledge/login.json',
    artifactType: 'knowledge', artifactId: 'login', revision: 'rev-1',
    appliedCrId: 'CR-KEPT', appliedDeltaId: 'DELTA-1',
    digest: 'a'.repeat(64), operation: 'replace',
  });
  assert.equal(record.appliedCrId, 'CR-KEPT');
  assert.equal(record.applied_at, undefined);
  assert.equal(canCleanupCr('CR-FREE', provenance), true);
  assert.equal(canCleanupCr('CR-KEPT', provenance), false);

  const operationPath = path.join(dir, 'operation.json');
  recordOperationState(operationPath, { result_state: 'uncertain', evidence: [] });
  assert.equal(loadOperationState(operationPath)?.result_state, 'uncertain');
  let replayed = false;
  assert.throws(() => guardOperationReapply(operationPath, () => { replayed = true; }), OperationUncertain);
  assert.equal(replayed, false);
});

test('guarded write preserves stale base and performs atomic replacement', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-lock-'));
  const master = path.join(dir, 'master.json');
  fs.writeFileSync(master, '{"a":1}', 'utf8');
  const base = contentRevision(master);

  const result = guardedWrite(
    { [master]: '{"a":2}' },
    { [master]: base },
    path.join(dir, 'runtime.lock'),
  );
  assert.equal(result[master], contentRevision(master));
  assert.deepEqual(JSON.parse(fs.readFileSync(master, 'utf8')), { a: 2 });

  assert.throws(() => guardedWrite(
    { [master]: '{"a":3}' },
    { [master]: base },
    path.join(dir, 'runtime.lock'),
  ), RevisionConflict);
});

test('local $ref resolution and pointer mapping', () => {
  const root = {
    $defs: { Name: { type: 'string' }, Entry: { type: 'object', properties: { name: { type: 'string' } } } },
    properties: {
      'a/b~c': { type: 'boolean' },
      entries: { type: 'array', items: { $ref: '#/$defs/Entry' } },
    },
  };
  assert.deepEqual(resolveLocalRef(root, '#/$defs/Name'), { type: 'string' });
  assert.deepEqual(resolveLocalRef(root, '#/properties/a~1b~0c'), { type: 'boolean' });
  assert.throws(() => resolveLocalRef(root, 'other.json#/Name'), /external/i);
  assert.throws(() => resolveLocalRef({ $defs: { A: { $ref: '#/$defs/B' }, B: { $ref: '#/$defs/A' } } }, '#/$defs/A'), /cycle/i);

  assert.equal(instancePointerToSchemaPointer('/entries/3/name', root), '/properties/entries/items/properties/name');
  assert.equal(instancePointerOverlaps('/entries/*/name', '/entries/0/name'), true);
  assert.equal(instancePointerOverlaps('/entries/0/name', '/entries/1/name'), false);

  const combinators = {
    type: 'object',
    properties: {
      choice: { oneOf: [{ type: 'integer' }, { type: 'string', minLength: 2 }] },
      blocked: { not: { const: 'forbidden' } },
    },
  };
  assert.throws(() => instancePointerToSchemaPointer('/choice', combinators as any), /ambiguous/i);
  assert.equal(instancePointerToSchemaPointer('/choice', combinators as any, { choice: 'ab' }), '/properties/choice');
  assert.throws(() => instancePointerToSchemaPointer('/blocked', combinators as any), /concrete/i);
  assert.equal(instancePointerToSchemaPointer('/blocked', combinators as any, { blocked: 'ok' }), '/properties/blocked');

  const refBranches = {
    $defs: {
      IntegerEntry: { type: 'object', properties: { name: { type: 'integer' } }, required: ['name'] },
      StringEntry: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
    },
    properties: {
      choice: { oneOf: [{ $ref: '#/$defs/IntegerEntry' }, { $ref: '#/$defs/StringEntry' }] },
    },
  };
  assert.equal(
    instancePointerToSchemaPointer('/choice/name', refBranches as any, { choice: { name: 'ok' } }),
    '/properties/choice/properties/name',
  );
  assert.throws(
    () => instancePointerToSchemaPointer('/choice/name', {
      $defs: {
        A: { type: 'object', properties: { name: { type: 'string' } } },
        B: { type: 'object', properties: { name: { type: 'string' } } },
      },
      properties: { choice: { oneOf: [{ $ref: '#/$defs/A' }, { $ref: '#/$defs/B' }] } },
    } as any, { choice: { name: 'ok' } }),
    /ambiguous oneOf/i,
  );
});

test('revision verification rejects missing and mismatched bases', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-revision-'));
  const registry = new RevisionRegistry(path.join(dir, 'revisions.json'));

  const existing = freezeApprovedDelta('existing', {
    master: 'missing.json',
    base_revision: 'rev-1',
  });
  assert.throws(() => verifyApprovedDelta('existing', existing, existing.snapshot, { registry }), RevisionConflict);
  assert.throws(() => verifyApprovedDelta('existing', existing, existing.snapshot, { registry, allowAbsent: true }), RevisionConflict);

  const absent = freezeApprovedDelta('absent', {
    master: 'new.json',
    base_revision: { kind: 'absent' },
  });
  assert.doesNotThrow(() => verifyApprovedDelta('absent', absent, absent.snapshot, { registry, allowAbsent: true }));

  const fileDelta = freezeApprovedDelta('file', { master: 'master.json', base_revision: 'expected-revision' });
  assert.throws(() => verifyApprovedDelta('file', fileDelta, fileDelta.snapshot, {
    master_path: 'master.json',
    file_content: { current: true },
  }), RevisionConflict);

  assert.throws(() => verifyApprovedDelta('existing', existing, existing.snapshot), RevisionConflict);
});

test('atomic registry write uses sibling temp and leaves registry loadable', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-atomic-registry-'));
  const registryPath = path.join(dir, 'revisions.json');
  const registry = new RevisionRegistry(registryPath);

  registry.set('master.json', 'rev-1');
  assert.equal(new RevisionRegistry(registryPath).get('master.json'), 'rev-1');
  assert.equal(fs.readFileSync(registryPath, 'utf8'), '{\n  "master.json": "rev-1"\n}\n');
  assert.deepEqual(fs.readdirSync(dir).filter((name) => /^\.revisions\.json\..*\.tmp$/.test(name)), []);
});

test('guarded multi-file writes require a journal and roll back on rename failure', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hive-journal-'));
  const first = path.join(dir, 'first.txt');
  const second = path.join(dir, 'second.txt');
  fs.writeFileSync(first, 'old-first', 'utf8');
  fs.writeFileSync(second, 'old-second', 'utf8');

  assert.throws(() => (guardedWrite as any)(
    { [first]: 'new-first', [second]: 'new-second' },
    {},
    path.join(dir, 'runtime.lock'),
  ), /operationJournal/i);

  const journalPath = path.join(dir, 'operation-journal.json');
  const originalRename = fs.renameSync;
  let renameCount = 0;
  fs.renameSync = ((oldPath: fs.PathLike, newPath: fs.PathLike) => {
    renameCount++;
    if (renameCount === 2) throw new Error('simulated rename failure');
    return originalRename(oldPath, newPath);
  }) as typeof fs.renameSync;

  try {
    assert.throws(() => (guardedWrite as any)(
      { [first]: 'new-first', [second]: 'new-second' },
      {},
      path.join(dir, 'runtime.lock'),
      {},
      { operationJournal: journalPath },
    ), /rename failure|rollback|uncertain/i);
  } finally {
    fs.renameSync = originalRename;
  }

  assert.equal(fs.readFileSync(first, 'utf8'), 'old-first');
  assert.equal(fs.readFileSync(second, 'utf8'), 'old-second');
  assert.equal(fs.existsSync(journalPath), true);
});
