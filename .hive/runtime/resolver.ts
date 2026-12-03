import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';

export type JsonPrimitive = null | boolean | number | string;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };
export type JsonSchema = { [key: string]: JsonValue };

export class ValueError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValueError';
  }
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function decodePointer(pointer: string): string[] {
  if (typeof pointer !== 'string') throw new TypeError('$ref must be a string');
  if (pointer === '') return [];
  if (!pointer.startsWith('/')) throw new ValueError('JSON Pointer must be empty or start with "/"');
  const tokens: string[] = [];
  for (const raw of pointer.slice(1).split('/')) {
    let decoded = '';
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] !== '~') decoded += raw[i];
      else {
        if (i + 1 >= raw.length || !['0', '1'].includes(raw[i + 1])) throw new ValueError('invalid JSON Pointer escape');
        decoded += raw[i + 1] === '0' ? '~' : '/';
        i++;
      }
    }
    tokens.push(decoded);
  }
  return tokens;
}

function pointerGet(document: JsonValue, pointer: string): JsonValue {
  let current: JsonValue = document;
  for (const token of decodePointer(pointer)) {
    if (current && typeof current === 'object' && !Array.isArray(current)) {
      if (!Object.prototype.hasOwnProperty.call(current, token)) throw new ValueError('missing JSON Pointer target');
      current = (current as Record<string, JsonValue>)[token];
    } else if (Array.isArray(current)) {
      if (token === '-' || token === '' || (token.length > 1 && token.startsWith('0')) || !/^\d+$/.test(token)) throw new ValueError('missing JSON Pointer target');
      const index = Number(token);
      if (index >= current.length) throw new ValueError('missing JSON Pointer target');
      current = current[index];
    } else {
      throw new ValueError('missing JSON Pointer target');
    }
  }
  return current;
}

export function resolveLocalRef(root: JsonSchema, ref: string): JsonValue {
  if (typeof ref !== 'string') throw new TypeError('$ref must be a string');
  if (!ref.startsWith('#')) throw new ValueError('external $ref is unresolved');
  if (ref === '#') return clone(root);
  if (!ref.startsWith('#/')) throw new ValueError('local $ref must be an empty fragment or JSON Pointer');

  let target = pointerGet(root as JsonValue, ref.slice(1));
  const seen = new Set<string>();
  while (target && typeof target === 'object' && !Array.isArray(target) && '$ref' in target) {
    const nestedRef = (target as Record<string, JsonValue>).$ref;
    if (typeof nestedRef !== 'string') throw new TypeError('$ref must be a string');
    if (!nestedRef.startsWith('#')) throw new ValueError('external $ref is unresolved');
    if (seen.has(nestedRef)) throw new ValueError('$ref cycle');
    seen.add(nestedRef);
    const nested = nestedRef === '#' ? root : pointerGet(root as JsonValue, nestedRef.slice(1));
    const siblings = { ...(target as Record<string, JsonValue>) };
    delete siblings.$ref;
    target = mergeSchemas(nested, siblings as JsonValue);
  }
  return clone(target);
}

function mergeSchemas(left: JsonValue, right: JsonValue): JsonValue {
  if (!left || typeof left !== 'object' || Array.isArray(left) || !right || typeof right !== 'object' || Array.isArray(right)) {
    if (JSON.stringify(left) === JSON.stringify(right)) return clone(left);
    throw new ValueError('ambiguous $ref/allOf merge: schemas disagree');
  }
  const merged = clone(left) as Record<string, JsonValue>;
  for (const [key, value] of Object.entries(right as Record<string, JsonValue>)) {
    if (!(key in merged)) merged[key] = clone(value);
    else merged[key] = mergeSchemas(merged[key], value);
  }
  return merged;
}

function resolveRefNode(node: JsonValue, root: JsonSchema, seen = new Set<string>()): JsonValue {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return clone(node);
  const record = node as Record<string, JsonValue>;
  if (!record.$ref) return clone(node);
  const ref = record.$ref;
  if (typeof ref !== 'string') throw new TypeError('$ref must be a string');
  if (!ref.startsWith('#')) throw new ValueError('external $ref is unresolved');
  if (seen.has(ref)) throw new ValueError('$ref cycle');
  const nextSeen = new Set(seen); nextSeen.add(ref);
  const target = resolveLocalRef(root, ref);
  const resolved = resolveRefNode(target, root, nextSeen);
  const siblings = { ...record }; delete siblings.$ref;
  return mergeSchemas(resolved, siblings);
}

function getInstance(instance: JsonValue | undefined, pointer: string): JsonValue | undefined {
  if (instance === undefined || instance === null) return undefined;
  let current: JsonValue = instance;
  for (const token of decodePointer(pointer)) {
    if (current && typeof current === 'object' && !Array.isArray(current)) {
      if (!Object.prototype.hasOwnProperty.call(current, token)) return undefined;
      current = (current as Record<string, JsonValue>)[token];
    } else if (Array.isArray(current)) {
      if (token === '*' || !/^\d+$/.test(token)) return undefined;
      current = current[Number(token)];
    } else return undefined;
  }
  return current;
}

function schemaForValidation(node: JsonValue, root: JsonSchema, seen: Set<string>): JsonValue {
  if (!node || typeof node !== 'object') return clone(node);
  if (Array.isArray(node)) return node.map((item) => schemaForValidation(item, root, seen));
  const resolved = resolveRefNode(node, root, new Set(seen));
  if (!resolved || typeof resolved !== 'object' || Array.isArray(resolved)) return clone(resolved);
  const output: Record<string, JsonValue> = {};
  for (const [key, value] of Object.entries(resolved as Record<string, JsonValue>)) {
    if (['properties', 'patternProperties', '$defs', 'definitions'].includes(key) && value && typeof value === 'object' && !Array.isArray(value)) {
      output[key] = Object.fromEntries(Object.entries(value as Record<string, JsonValue>).map(([name, child]) => [name, schemaForValidation(child, root, seen)]));
    } else if (['items', 'not', 'contains'].includes(key)) output[key] = schemaForValidation(value, root, seen);
    else if (['oneOf', 'anyOf', 'allOf'].includes(key) && Array.isArray(value)) output[key] = value.map((child) => schemaForValidation(child, root, seen));
    else output[key] = clone(value);
  }
  return output;
}

function ajvValidate(schema: JsonValue, root: JsonSchema, data: JsonValue): boolean {
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  const resolved = schemaForValidation(schema, root, new Set());
  return Boolean(ajv.validate(resolved as object, data));
}

function resolveCombinators(schema: JsonValue, root: JsonSchema, instancePointer: string, instance: JsonValue | undefined): JsonValue {
  let resolved = resolveRefNode(schema, root);
  if (resolved && typeof resolved === 'object' && !Array.isArray(resolved) && Object.prototype.hasOwnProperty.call(resolved, 'allOf')) {
    const record = resolved as Record<string, JsonValue>; const branches = record.allOf;
    if (!Array.isArray(branches)) throw new ValueError('allOf must be an array');
    const siblings = { ...record }; delete siblings.allOf; resolved = siblings;
    for (const branch of branches) resolved = mergeSchemas(resolved, resolveRefNode(branch, root));
  }
  if (!resolved || typeof resolved !== 'object' || Array.isArray(resolved)) return resolved;
  const record = resolved as Record<string, JsonValue>;
  const nodeInstance = getInstance(instance, instancePointer);
  for (const keyword of ['oneOf', 'anyOf']) {
    if (!Object.prototype.hasOwnProperty.call(record, keyword)) continue;
    const branches = record[keyword];
    if (!Array.isArray(branches)) throw new ValueError(`${keyword} must be an array`);
    if (nodeInstance === undefined) throw new ValueError(`ambiguous ${keyword}: no concrete instance`);
    const resolvedBranches = branches.map((branch) => resolveRefNode(branch, root));
    let matched: JsonValue | undefined;
    let matches = 0;
    for (const branch of resolvedBranches) {
      if (ajvValidate(branch, root, nodeInstance)) {
        matches++;
        matched = branch;
      }
    }
    if (matches !== 1) throw new ValueError(`ambiguous ${keyword}: expected exactly one concrete match`);
    const sibling = { ...record }; delete sibling[keyword];
    return mergeSchemas(sibling, matched as JsonValue);
  }
  if (Object.prototype.hasOwnProperty.call(record, 'not')) {
    if (nodeInstance === undefined) throw new ValueError('ambiguous not: concrete instance required');
    if (ajvValidate(record.not, root, nodeInstance)) throw new ValueError('concrete instance matches forbidden not schema');
    delete record.not;
  }
  return record;
}

function encodePointerToken(token: string): string { return token.replace(/~/g, '~0').replace(/\//g, '~1'); }

function childLocations(
  root: JsonSchema, location: string, token: string, array: boolean,
  nodeInstance: JsonValue | undefined, active = new Set<string>(),
): string[] {
  if (active.has(location)) throw new ValueError('$ref cycle');
  const next = new Set(active); next.add(location);
  const node = pointerGet(root as JsonValue, location);
  if (!node || typeof node !== 'object' || Array.isArray(node)) return [];
  const record = node as Record<string, JsonValue>;
  const found: string[] = [];
  if (array && Object.prototype.hasOwnProperty.call(record, 'items')) found.push(`${location}/items`);
  if (!array && record.properties && typeof record.properties === 'object' && !Array.isArray(record.properties)
    && Object.prototype.hasOwnProperty.call(record.properties, token)) {
    found.push(`${location}/properties/${encodePointerToken(token)}`);
  }
  if (Object.prototype.hasOwnProperty.call(record, '$ref')) {
    const ref = record.$ref;
    if (typeof ref !== 'string') throw new TypeError('$ref must be a string');
    if (!ref.startsWith('#')) throw new ValueError('external $ref is unresolved');
    if (ref !== '#' && !ref.startsWith('#/')) throw new ValueError('local $ref must be an empty fragment or JSON Pointer');
    found.push(...childLocations(root, ref.slice(1), token, array, nodeInstance, next));
  }
  for (const keyword of ['allOf', 'oneOf', 'anyOf']) {
    const branches = record[keyword];
    if (branches === undefined) continue;
    if (!Array.isArray(branches)) throw new ValueError(`${keyword} must be an array`);
    if (keyword !== 'allOf' && nodeInstance === undefined) throw new ValueError(`ambiguous ${keyword}: no concrete instance`);
    const selected = branches.map((branch, index) => ({ branch, index }))
      .filter(({ branch }) => keyword === 'allOf' || ajvValidate(branch, root, nodeInstance as JsonValue));
    if (keyword !== 'allOf' && selected.length !== 1) throw new ValueError(`ambiguous ${keyword}: expected exactly one concrete match`);
    for (const { index } of selected) found.push(...childLocations(root, `${location}/${keyword}/${index}`, token, array, nodeInstance, next));
  }
  return [...new Set(found)];
}

export interface InstanceSchemaMapping {
  schemaPointers: string[];
  schema: JsonValue;
}

export function instancePointerToSchemaMapping(
  instancePointer: string,
  rootSchema: JsonSchema,
  instance?: JsonValue,
): InstanceSchemaMapping {
  if (typeof rootSchema !== 'object' || rootSchema === null || Array.isArray(rootSchema)) throw new TypeError('root_schema must be an object');
  if (typeof instancePointer !== 'string' || (!instancePointer.startsWith('/') && instancePointer !== '')) throw new ValueError('invalid instance JSON Pointer');
  const tokens = decodePointer(instancePointer);
  let schemaPointers = [''];
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    const nodePointer = index === 0 ? '' : '/' + tokens.slice(0, index).map(encodePointerToken).join('/');
    const nextLocations = new Set<string>();
    for (const schemaPointer of schemaPointers) {
      const schema = resolveCombinators(pointerGet(rootSchema, schemaPointer), rootSchema, nodePointer, instance);
      if (schema && typeof schema === 'object' && !Array.isArray(schema)) {
        const array = (schema as Record<string, JsonValue>).type === 'array';
        if (array && token !== '*' && !/^(0|[1-9]\d*)$/.test(token)) {
          throw new ValueError('array instance pointer requires a canonical numeric index or wildcard');
        }
        for (const location of childLocations(
          rootSchema,
          schemaPointer,
          token,
          array,
          getInstance(instance, nodePointer),
        )) {
          nextLocations.add(location);
        }
      }
    }
    if (nextLocations.size === 0) throw new ValueError(`missing schema property: ${token}`);
    schemaPointers = [...nextLocations];
  }
  const resolvedSchemas = schemaPointers.map((schemaPointer) => (
    resolveCombinators(pointerGet(rootSchema, schemaPointer), rootSchema, instancePointer, instance)
  ));
  const mergedSchema = resolvedSchemas.reduce((merged, current) => mergeSchemas(merged, current));
  return { schemaPointers, schema: mergedSchema };
}

export function instancePointerToSchemaPointer(
  instancePointer: string,
  rootSchema: JsonSchema,
  instance?: JsonValue,
): string {
  return instancePointerToSchemaMapping(instancePointer, rootSchema, instance).schemaPointers[0] || '';
}

export function instancePointerOverlaps(left: string, right: string, rootSchema?: JsonSchema): boolean {
  const leftTokens = decodePointer(left);
  const rightTokens = decodePointer(right);
  if (leftTokens.length !== rightTokens.length) return false;
  for (let i = 0; i < leftTokens.length; i++) {
    if (leftTokens[i] === rightTokens[i]) continue;
    if (leftTokens[i] !== '*' && rightTokens[i] !== '*') return false;
    if (rootSchema) {
      const parent = i === 0 ? '' : '/' + leftTokens.slice(0, i).map(encodePointerToken).join('/');
      const schema = instancePointerToSchemaMapping(parent, rootSchema).schema;
      if (!schema || typeof schema !== 'object' || Array.isArray(schema)) throw new ValueError('ambiguous wildcard parent');
      if (schema.type === 'array') {
        const other = leftTokens[i] === '*' ? rightTokens[i] : leftTokens[i];
        if (!/^(0|[1-9]\d*)$/.test(other)) return false;
      } else if (schema.type === 'object' || (schema.type === undefined && schema.properties)) {
        return false;
      } else {
        throw new ValueError('ambiguous wildcard parent');
      }
    }
  }
  return true;
}
