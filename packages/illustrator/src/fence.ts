const FENCE = "```";

/** A (possibly partial) line that is, or could still become, a markdown fence line. */
function maybeFence(partialLine: string): boolean {
  const t = partialLine.trimStart();
  return t.startsWith(FENCE) || FENCE.startsWith(t);
}

/**
 * Drop markdown code-fence lines (```` ``` ````, ```` ```openui ````…) from a text stream,
 * including fences split across chunks. Other text is passed through as soon as it is known
 * not to start a fence line, so streaming latency is unaffected.
 */
export async function* stripFences(src: AsyncIterable<string>): AsyncIterable<string> {
  let held = ""; // start of current line, held because it might be a fence
  let passing = false; // current line already proven not to be a fence
  for await (const chunk of src) {
    let out = "";
    let rest = chunk;
    while (rest.length) {
      const nl = rest.indexOf("\n");
      const piece = nl === -1 ? rest : rest.slice(0, nl + 1);
      rest = nl === -1 ? "" : rest.slice(nl + 1);
      if (passing) {
        out += piece;
      } else {
        held += piece;
        const line = held.endsWith("\n") ? held.slice(0, -1).replace(/\r$/, "") : held;
        if (held.endsWith("\n")) {
          if (!line.trimStart().startsWith(FENCE)) out += held;
          held = "";
        } else if (!maybeFence(line)) {
          out += held;
          held = "";
          passing = true;
        }
      }
      if (piece.endsWith("\n")) passing = false;
    }
    if (out) yield out;
  }
  if (held && !held.trimStart().startsWith(FENCE)) yield held;
}

/**
 * Return the text needed to terminate whatever a (possibly truncated) OpenUI Lang program left
 * open — an unterminated string and unclosed ( [ { — followed by a newline, so a following
 * statement block parses on its own instead of being swallowed as arguments.
 */
export function closeOpenConstructs(text: string): string {
  const stack: string[] = [];
  let quote: string | null = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      else if (c === "\n") quote = null; // strings don't span lines
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === "/" && text[i + 1] === "/") {
      const nl = text.indexOf("\n", i);
      if (nl === -1) break;
      i = nl;
    } else if (c === "(") stack.push(")");
    else if (c === "[") stack.push("]");
    else if (c === "{") stack.push("}");
    else if (c === ")" || c === "]" || c === "}") {
      if (stack[stack.length - 1] === c) stack.pop();
    }
  }
  return (quote ?? "") + stack.reverse().join("") + "\n";
}
