import { createParser, type LibraryJSONSchema, type Parser } from "@openuidev/lang-core";

const parsers = new WeakMap<object, Parser>();

function parserFor(schema: object): Parser {
  let p = parsers.get(schema);
  if (!p) {
    p = createParser(schema as LibraryJSONSchema, "Scene");
    parsers.set(schema, p);
  }
  return p;
}

/**
 * Validate a complete OpenUI Lang program against a library JSON schema.
 * Invalid = parser errors (warnings ignored), no root, truncated input, or unresolved references.
 * Orphaned statements are allowed (needed so a `// fallback` block can supersede a broken root).
 */
export function validateProgram(text: string, schema: object): { ok: boolean; errors: string[] } {
  let result;
  try {
    result = parserFor(schema).parse(text);
  } catch (e) {
    return { ok: false, errors: [`parser threw: ${e instanceof Error ? e.message : String(e)}`] };
  }
  const errors = result.meta.errors.filter((e) => e.severity !== "warning").map((e) => e.message);
  if (!result.root && !result.rootExpression) errors.push("no root component");
  if (result.meta.incomplete) errors.push("program is incomplete (truncated)");
  for (const name of result.meta.unresolved) errors.push(`unresolved reference: ${name}`);
  return { ok: errors.length === 0, errors };
}
