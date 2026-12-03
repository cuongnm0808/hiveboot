'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const POLICIES = new Set(['error', 'skip', 'overwrite', 'ask']);
const NOFOLLOW = fs.constants.O_NOFOLLOW || 0;
const LEGACY_PATHS = new Set([
  '.github/instructions/hive.instructions.md',
  '.claude/rules/hive.md',
  '.cursor/rules/hive.mdc',
  '.kiro/steering/hive.md',
]);

function emptyResult() {
  return {
    created: [],
    overwritten: [],
    skipped: [],
    unchanged: [],
    removedLegacy: [],
    warnings: [],
  };
}

function installerError(message, result = emptyResult(), cause) {
  const error = cause ? new Error(message, { cause }) : new Error(message);
  error.result = result;
  return error;
}

function normalizeDestination(destination) {
  if (typeof destination !== 'string' || destination.length === 0) {
    throw new Error('Manifest destination must be a non-empty relative path');
  }
  if (
    destination.startsWith('/')
    || /^[A-Za-z]:/.test(destination)
    || destination.includes('\\')
    || destination.includes('\0')
  ) {
    throw new Error(`Unsafe manifest path: ${destination}`);
  }
  const segments = destination.split('/');
  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
    throw new Error(`Unsafe manifest path: ${destination}`);
  }
  if (segments.some((segment) => (
    /[\u0000-\u001f<>:"|?*]/.test(segment)
    || /[. ]$/.test(segment)
    || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(segment)
  ))) {
    throw new Error(`Unsafe manifest path for a supported platform: ${destination}`);
  }
  return segments;
}

function lstatOrMissing(target) {
  try {
    return fs.lstatSync(target, { bigint: true });
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
    throw error;
  }
}

function sameIdentity(left, right) {
  return left.dev === right.dev && left.ino === right.ino;
}

function sameFileState(left, right) {
  return sameIdentity(left, right)
    && left.size === right.size
    && left.mtimeNs === right.mtimeNs
    && left.ctimeNs === right.ctimeNs;
}

function destinationPath(rootPath, segments) {
  return path.join(rootPath, ...segments);
}

function assertDirectory(target, relativePath) {
  const stats = lstatOrMissing(target);
  if (!stats) return null;
  if (stats.isSymbolicLink()) throw new Error(`Refusing symlink directory component: ${relativePath}`);
  if (!stats.isDirectory()) throw new Error(`Destination parent is not a directory: ${relativePath}`);
  return stats;
}

function assertRoot(rootPath, rootStats) {
  const current = assertDirectory(rootPath, '.');
  if (!current || !sameIdentity(current, rootStats)) {
    throw new Error('Project root changed since preflight');
  }
}

function captureParent(rootPath, segments) {
  const chain = [];
  let missing = false;
  for (let index = 0; index < segments.length - 1; index += 1) {
    const relativeDirectory = segments.slice(0, index + 1).join('/');
    const currentPath = destinationPath(rootPath, segments.slice(0, index + 1));
    const stats = missing ? null : assertDirectory(currentPath, relativeDirectory);
    if (!stats) missing = true;
    chain.push({ relativePath: relativeDirectory, segments: segments.slice(0, index + 1), stats });
  }
  return chain;
}

function verifyParents(rootPath, rootStats, entry, createDirectories, createdDirectories) {
  assertRoot(rootPath, rootStats);
  for (const component of entry.parentChain) {
    const target = destinationPath(rootPath, component.segments);
    const expected = component.stats || createdDirectories.get(component.relativePath);
    const current = assertDirectory(target, component.relativePath);
    if (expected) {
      if (!current || !sameIdentity(current, expected)) {
        throw new Error(`Destination directory changed since preflight: ${component.relativePath}`);
      }
    } else if (current) {
      throw new Error(`Destination directory changed since preflight: ${component.relativePath}`);
    } else if (createDirectories) {
      try {
        fs.mkdirSync(target);
      } catch (cause) {
        throw new Error(`Unable to create destination directory safely: ${component.relativePath}`, { cause });
      }
      const created = assertDirectory(target, component.relativePath);
      if (!created) throw new Error(`Unable to create destination directory: ${component.relativePath}`);
      createdDirectories.set(component.relativePath, created);
    } else {
      return false;
    }
  }
  return true;
}

function readDestination(rootPath, entry) {
  const target = destinationPath(rootPath, entry.segments);
  const before = lstatOrMissing(target);
  if (!before) return null;
  if (before.isSymbolicLink()) throw new Error(`Refusing symlink destination: ${entry.path}`);
  if (!before.isFile()) throw new Error(`Destination is not a regular file: ${entry.path}`);

  let descriptor;
  try {
    descriptor = fs.openSync(target, fs.constants.O_RDONLY | NOFOLLOW);
    const opened = fs.fstatSync(descriptor, { bigint: true });
    if (!opened.isFile() || !sameIdentity(before, opened)) {
      throw new Error(`Destination changed during validation: ${entry.path}`);
    }
    return { stats: opened, content: fs.readFileSync(descriptor) };
  } catch (cause) {
    throw new Error(`Unable to safely read destination: ${entry.path}`, { cause });
  } finally {
    if (descriptor !== undefined) fs.closeSync(descriptor);
  }
}

function readInitialState(rootPath, entry) {
  const parentsExist = verifyParents(rootPath, entry.rootStats, entry, false, new Map());
  if (!parentsExist) return { initialState: 'missing' };
  const existing = readDestination(rootPath, entry);
  if (!existing) return { initialState: 'missing' };
  if (existing.content.equals(entry.content)) {
    return { initialState: 'unchanged', snapshot: existing.stats };
  }
  return { initialState: 'conflict', snapshot: existing.stats, existing: existing.content };
}

function preflight(rootPath, rootStats, manifest) {
  if (!Array.isArray(manifest)) throw new TypeError('manifest must be an array');
  const seen = new Set();
  return manifest.map((entry) => {
    if (!entry || typeof entry !== 'object') throw new Error('Manifest entries must be objects');
    const segments = normalizeDestination(entry.path);
    const relativePath = segments.join('/');
    if (seen.has(relativePath)) throw new Error(`Duplicate manifest destination: ${relativePath}`);
    seen.add(relativePath);
    if (!Buffer.isBuffer(entry.content) && typeof entry.content !== 'string') {
      throw new Error(`Manifest content must be a Buffer or string: ${relativePath}`);
    }
    const planned = {
      path: relativePath,
      segments,
      rootStats,
      content: Buffer.isBuffer(entry.content) ? entry.content : Buffer.from(entry.content),
    };
    planned.parentChain = captureParent(rootPath, segments);
    return { ...planned, ...readInitialState(rootPath, planned) };
  });
}

function preflightLegacy(rootPath, rootStats, legacyFiles) {
  if (!Array.isArray(legacyFiles)) throw new TypeError('legacyFiles must be an array');
  const seen = new Set();
  const warnings = [];
  const matching = [];

  for (const legacy of legacyFiles) {
    if (!legacy || typeof legacy !== 'object') throw new Error('Legacy migration entries must be objects');
    const segments = normalizeDestination(legacy.path);
    const relativePath = segments.join('/');
    if (!LEGACY_PATHS.has(relativePath)) {
      throw new Error(`Unsupported legacy migration destination: ${relativePath}`);
    }
    if (seen.has(relativePath)) throw new Error(`Duplicate legacy migration destination: ${relativePath}`);
    seen.add(relativePath);
    if (!Buffer.isBuffer(legacy.content) && typeof legacy.content !== 'string') {
      throw new Error(`Legacy migration content must be a Buffer or string: ${relativePath}`);
    }

    let parentChain;
    try {
      parentChain = captureParent(rootPath, segments);
    } catch (cause) {
      warnings.push(`Preserved legacy integration ${relativePath}: ${cause.message}`);
      continue;
    }
    if (parentChain.some((component) => !component.stats)) continue;

    const entry = {
      path: relativePath,
      segments,
      rootStats,
      parentChain,
      content: Buffer.isBuffer(legacy.content) ? legacy.content : Buffer.from(legacy.content),
    };
    let existing;
    try {
      existing = readDestination(rootPath, entry);
    } catch (cause) {
      warnings.push(`Preserved legacy integration ${relativePath}: ${cause.message}`);
      continue;
    }
    if (!existing) continue;
    if (!existing.content.equals(entry.content)) {
      warnings.push(`Preserved modified legacy integration ${relativePath}; it does not match the previous installer format.`);
      continue;
    }
    matching.push({
      ...entry,
      snapshot: existing.stats,
    });
  }

  return { matching, warnings };
}

function verifyInitialState(rootPath, entry, createdDirectories = new Map(), createDirectories = false) {
  const parentsExist = verifyParents(
    rootPath,
    entry.rootStats,
    entry,
    createDirectories,
    createdDirectories,
  );
  if (!parentsExist) {
    if (entry.initialState !== 'missing') throw new Error(`Destination changed since preflight: ${entry.path}`);
    return;
  }

  const current = readDestination(rootPath, entry);
  if (entry.initialState === 'missing') {
    if (current) throw new Error(`Destination changed since preflight: ${entry.path}`);
    return;
  }
  if (!current || !sameFileState(current.stats, entry.snapshot)) {
    throw new Error(`Destination changed since preflight: ${entry.path}`);
  }
  const expected = entry.initialState === 'unchanged' ? entry.content : entry.existing;
  if (!current.content.equals(expected)) {
    throw new Error(`Destination changed since preflight: ${entry.path}`);
  }
}

function removeLegacyFile(rootPath, entry, result) {
  const parentsExist = verifyParents(rootPath, entry.rootStats, entry, false, new Map());
  if (!parentsExist) {
    throw new Error(`Legacy integration path changed since preflight: ${entry.path}`);
  }

  const current = readDestination(rootPath, entry);
  if (
    !current
    || !sameFileState(current.stats, entry.snapshot)
    || !current.content.equals(entry.content)
  ) {
    throw new Error(`Legacy integration changed since preflight: ${entry.path}`);
  }

  fs.unlinkSync(destinationPath(rootPath, entry.segments));
  result.removedLegacy.push(entry.path);
}

function writeNewFile(rootPath, entry, result, createdDirectories) {
  verifyInitialState(rootPath, entry, createdDirectories, true);
  const target = destinationPath(rootPath, entry.segments);
  const descriptor = fs.openSync(
    target,
    fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | NOFOLLOW,
    0o666,
  );
  result.created.push(entry.path);
  try {
    fs.writeFileSync(descriptor, entry.content);
  } finally {
    fs.closeSync(descriptor);
  }
}

function writeReplacement(rootPath, entry, result, createdDirectories) {
  const target = destinationPath(rootPath, entry.segments);
  const parent = path.dirname(target);
  const temporaryPath = path.join(
    parent,
    `.hive-install-${process.pid}-${crypto.randomBytes(12).toString('hex')}`,
  );
  let descriptor;
  let temporaryCreated = false;
  try {
    descriptor = fs.openSync(
      temporaryPath,
      fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | NOFOLLOW,
      0o600,
    );
    temporaryCreated = true;
    fs.writeFileSync(descriptor, entry.content);
    fs.fsyncSync(descriptor);
    if (process.platform !== 'win32') {
      fs.fchmodSync(descriptor, Number(entry.snapshot.mode & 0o777n));
      fs.fsyncSync(descriptor);
    }
    fs.closeSync(descriptor);
    descriptor = undefined;

    verifyInitialState(rootPath, entry, createdDirectories, true);
    fs.renameSync(temporaryPath, target);
    result.overwritten.push(entry.path);
  } finally {
    if (descriptor !== undefined) fs.closeSync(descriptor);
    if (temporaryCreated) {
      try {
        fs.unlinkSync(temporaryPath);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
  }
}

function writeEntry(rootPath, entry, result, createdDirectories) {
  verifyInitialState(rootPath, entry, createdDirectories, true);
  if (entry.initialState === 'missing') {
    writeNewFile(rootPath, entry, result, createdDirectories);
  } else {
    writeReplacement(rootPath, entry, result, createdDirectories);
  }
}

async function install({
  projectRoot,
  manifest,
  conflictPolicy,
  chooseConflict,
  legacyFiles = [],
  removeLegacy = false,
  askLegacy,
  chooseLegacyRemoval,
} = {}) {
  const result = emptyResult();
  if (!projectRoot || typeof projectRoot !== 'string') throw installerError('projectRoot is required');
  if (!POLICIES.has(conflictPolicy)) throw installerError(`Invalid conflict policy: ${String(conflictPolicy)}`);

  let rootPath;
  let rootStats;
  let entries;
  let legacyPlan;
  try {
    rootPath = fs.realpathSync(projectRoot);
    rootStats = fs.lstatSync(rootPath, { bigint: true });
    if (rootStats.isSymbolicLink() || !rootStats.isDirectory()) {
      throw new Error('Project root is not a real directory');
    }
    entries = preflight(rootPath, rootStats, manifest);
    legacyPlan = preflightLegacy(rootPath, rootStats, legacyFiles);
    result.warnings.push(...legacyPlan.warnings);
  } catch (cause) {
    throw installerError(`Installer preflight failed: ${cause.message}`, result, cause);
  }

  const conflicts = entries.filter((entry) => entry.initialState === 'conflict');
  const decisions = new Map();
  const legacyDecisions = new Set();
  const promptForLegacy = askLegacy ?? conflictPolicy === 'ask';
  if (conflictPolicy === 'error' && conflicts.length > 0) {
    throw installerError(`Conflicting files: ${conflicts.map((entry) => entry.path).join(', ')}`, result);
  }
  if (conflictPolicy === 'ask') {
    if (typeof chooseConflict !== 'function') throw installerError('A conflict chooser is required for ask policy');
    try {
      for (const entry of conflicts) {
        const decision = await chooseConflict(entry.path);
        if (decision !== 'skip' && decision !== 'overwrite') {
          throw new Error(`Invalid conflict decision for ${entry.path}: ${String(decision)}`);
        }
        decisions.set(entry.path, decision);
      }
    } catch (cause) {
      throw installerError(`Unable to resolve installation conflicts: ${cause.message}`, result, cause);
    }
  }

  try {
    for (const entry of legacyPlan.matching) {
      if (promptForLegacy) {
        if (typeof chooseLegacyRemoval !== 'function') {
          throw new Error('A legacy migration chooser is required for ask policy');
        }
        const decision = await chooseLegacyRemoval(entry.path);
        if (decision !== 'remove' && decision !== 'keep') {
          throw new Error(`Invalid legacy migration decision for ${entry.path}: ${String(decision)}`);
        }
        if (decision === 'remove') legacyDecisions.add(entry.path);
        else result.warnings.push(`Preserved matching legacy integration ${entry.path} by choice.`);
      } else if (removeLegacy) {
        legacyDecisions.add(entry.path);
      } else {
        result.warnings.push(`Preserved matching legacy integration ${entry.path}; use --remove-legacy to remove it.`);
      }
    }
  } catch (cause) {
    throw installerError(`Unable to resolve legacy migration decisions: ${cause.message}`, result, cause);
  }

  try {
    for (const entry of entries) verifyInitialState(rootPath, entry);
  } catch (cause) {
    throw installerError(`Installer validation failed: ${cause.message}`, result, cause);
  }

  if (
    process.platform === 'win32'
    && conflicts.some((entry) => (
      (conflictPolicy === 'ask' ? decisions.get(entry.path) : conflictPolicy) === 'overwrite'
    ))
  ) {
    throw installerError(
      'Overwriting existing files on Windows is unsupported because the portable Node.js filesystem API cannot preserve the existing file ACL during atomic replacement. New files can still be installed.',
      result,
    );
  }

  const createdDirectories = new Map();
  for (const entry of entries) {
    if (entry.initialState === 'unchanged') continue;
    if (entry.initialState === 'conflict') {
      const decision = conflictPolicy === 'ask' ? decisions.get(entry.path) : conflictPolicy;
      if (decision === 'skip') {
        result.skipped.push(entry.path);
        continue;
      }
    }
    try {
      writeEntry(rootPath, entry, result, createdDirectories);
    } catch (cause) {
      throw installerError(`Installation failed at ${entry.path}: ${cause.message}`, result, cause);
    }
  }

  try {
    for (const entry of entries) {
      if (entry.initialState === 'unchanged') {
        verifyInitialState(rootPath, entry, createdDirectories);
      }
    }
  } catch (cause) {
    throw installerError(`Installer validation failed before reporting: ${cause.message}`, result, cause);
  }

  result.unchanged = entries
    .filter((entry) => entry.initialState === 'unchanged')
    .map((entry) => entry.path);

  for (const entry of legacyPlan.matching) {
    if (!legacyDecisions.has(entry.path)) continue;
    try {
      removeLegacyFile(rootPath, entry, result);
    } catch (cause) {
      throw installerError(`Legacy migration failed at ${entry.path}: ${cause.message}`, result, cause);
    }
  }

  return result;
}

module.exports = { install };
