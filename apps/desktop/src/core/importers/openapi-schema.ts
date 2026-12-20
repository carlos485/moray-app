import { asArray, asRecord, asString, type JsonRecord } from './json-guards';

const MAX_DEPTH = 6;
const REF_PREFIX = '#/';
const FORMAT_EXAMPLES: Record<string, string> = {
  'date-time': '2024-01-01T00:00:00Z',
  date: '2024-01-01',
  uuid: '00000000-0000-0000-0000-000000000000',
  email: 'user@example.com',
  uri: 'https://example.com',
};

/** Follows a local `$ref` (`#/components/schemas/User`) inside the document. */
export function resolveRef(document: JsonRecord, value: unknown): unknown {
  let current = value;
  for (let hops = 0; hops < MAX_DEPTH; hops += 1) {
    const ref = asString(asRecord(current)?.$ref);
    if (!ref.startsWith(REF_PREFIX)) return current;
    current = ref
      .slice(REF_PREFIX.length)
      .split('/')
      .map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'))
      .reduce<unknown>((node, key) => asRecord(node)?.[key], document);
  }
  return current;
}

function scalarExample(schema: JsonRecord): unknown {
  switch (asString(schema.type)) {
    case 'integer':
    case 'number':
      return 0;
    case 'boolean':
      return false;
    default:
      return FORMAT_EXAMPLES[asString(schema.format)] ?? 'string';
  }
}

function objectExample(document: JsonRecord, schema: JsonRecord, depth: number): JsonRecord {
  const properties = asRecord(schema.properties) ?? {};
  return Object.fromEntries(
    Object.entries(properties).map(([name, property]) => [
      name,
      exampleFromSchema(document, property, depth + 1),
    ]),
  );
}

function mergedAllOf(document: JsonRecord, parts: unknown[], depth: number): JsonRecord {
  return parts.reduce<JsonRecord>((merged, part) => {
    const example = exampleFromSchema(document, part, depth + 1);
    return { ...merged, ...(asRecord(example) ?? {}) };
  }, {});
}

/** A plausible value for a schema: declared examples first, then a value per type. */
export function exampleFromSchema(document: JsonRecord, value: unknown, depth = 0): unknown {
  const schema = asRecord(resolveRef(document, value));
  if (!schema || depth > MAX_DEPTH) return null;
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;
  const options = asArray(schema.enum);
  if (options.length > 0) return options[0];
  if (Array.isArray(schema.allOf)) return mergedAllOf(document, schema.allOf, depth);
  const alternative = asArray(schema.oneOf)[0] ?? asArray(schema.anyOf)[0];
  if (alternative !== undefined) return exampleFromSchema(document, alternative, depth + 1);
  if (schema.type === 'array') return [exampleFromSchema(document, schema.items, depth + 1)];
  if (schema.type === 'object' || schema.properties !== undefined) {
    return objectExample(document, schema, depth);
  }
  return scalarExample(schema);
}
