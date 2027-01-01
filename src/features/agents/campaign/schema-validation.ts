import type { JsonSchema } from './types.js';
import { AgentError } from './errors.js';

// Dependency-free validator for the exported JSON Schema subset used in this package.
// It is deliberately not advertised as a complete JSON Schema implementation.
export function assertSchema(value: unknown, schema: JsonSchema, path = '$'): void {
  const fail = () => { throw new AgentError('INVALID_SCHEMA', `Invalid value at ${path}`); };
  if (schema.enum && !schema.enum.includes(value)) fail();
  if (schema.type === 'string') {
    if (typeof value !== 'string') return fail();
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) fail();
    if (value.length < (schema.minLength ?? 0) || value.length > (schema.maxLength ?? Infinity)) fail();
  } else if (schema.type === 'boolean') {
    if (typeof value !== 'boolean') fail();
  } else if (schema.type === 'number' || schema.type === 'integer') {
    if (typeof value !== 'number' || !Number.isFinite(value)) return fail();
    if (schema.type === 'integer' && !Number.isInteger(value)) fail();
    if (value < (schema.minimum ?? -Infinity) || value > (schema.maximum ?? Infinity)) fail();
  } else if (schema.type === 'array') {
    if (!Array.isArray(value)) return fail();
    if (value.length < (schema.minItems ?? 0) || value.length > (schema.maxItems ?? Infinity)) fail();
    value.forEach((v, i) => schema.items && assertSchema(v, schema.items, `${path}[${i}]`));
  } else if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return fail();
    const obj = value as Record<string, unknown>;
    for (const k of schema.required ?? []) if (!Object.hasOwn(obj, k)) fail();
    for (const [k, v] of Object.entries(obj)) {
      if (!Object.hasOwn(schema.properties ?? {}, k)) {
        if (schema.additionalProperties === false) fail();
      } else assertSchema(v, schema.properties![k], `${path}.${k}`);
    }
  }
}
