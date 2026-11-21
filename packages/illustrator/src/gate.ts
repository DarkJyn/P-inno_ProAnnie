/**
 * Output gate: nothing from the model reaches the client until it is clearly an OpenUI Lang
 * program. Leading blank lines and `//` comments are held; a leading non-statement preamble
 * (prose) is dropped; if no `name = Component(` statement starts within the first `limit`
 * characters the stream is rejected with NotOpenUIError (caller emits the fallback), so a
 * free-form essay never reaches the child's screen.
 */
export class NotOpenUIError extends Error {
  constructor() {
    super("model output is not an OpenUI Lang program");
    this.name = "NotOpenUIError";
  }
}

/** `root = Scene(` or `name = Component(` (component known to the schema). */
function statementStart(line: string, components: Set<string>): boolean {
  const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([A-Z][A-Za-z0-9_]*)\s*\(/.exec(line);
  return !!m && (components.size === 0 || components.has(m[2]!));
}

export function schemaComponents(schema: object): Set<string> {
  return new Set(Object.keys((schema as { $defs?: Record<string, unknown> }).$defs ?? {}));
}

export async function* gateOpenUI(
  src: AsyncIterable<string>,
  components: Set<string>,
  limit = 200,
): AsyncIterable<string> {
  let open = false;
  let kept = ""; // held blank/comment lines (forwarded once a statement is found)
  let line = ""; // current, possibly partial, candidate line
  let seen = 0; // chars examined before a statement was found
  for await (const chunk of src) {
    if (open) {
      yield chunk;
      continue;
    }
    let rest = chunk;
    while (rest.length) {
      const nl = rest.indexOf("\n");
      line += nl === -1 ? rest : rest.slice(0, nl + 1);
      rest = nl === -1 ? "" : rest.slice(nl + 1);
      if (statementStart(line, components)) {
        open = true;
        const out = kept + line + rest;
        rest = "";
        yield out;
        break;
      }
      if (!line.endsWith("\n")) break; // partial line: wait for more
      seen += line.length;
      const t = line.trim();
      if (t === "" || t.startsWith("//")) kept += line; // keep harmless lines
      // else: prose preamble line → dropped, never forwarded
      line = "";
      if (seen > limit) throw new NotOpenUIError();
    }
    if (!open && seen + line.length > limit) throw new NotOpenUIError();
  }
  if (!open) throw new NotOpenUIError();
}
