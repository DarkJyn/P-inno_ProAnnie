"use client";
/** Khung mã có tô màu cho OpenUI Lang / JSON, có số dòng, tự cuộn theo mã đang stream. */
import { Fragment, memo, useEffect, useRef, type ReactNode } from "react";

const TOKEN =
  /(\/\/.*$)|("(?:[^"\\]|\\.)*"?)|(\b(?:true|false|null)\b)|(-?\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|([()[\]{},:=])|(\s+)|(.)/gy;

/** Một dòng → các <span> theo loại token. Dòng nào cũng độc lập nên có thể memo theo nội dung. */
export function highlightLine(line: string): ReactNode[] {
  const out: ReactNode[] = [];
  TOKEN.lastIndex = 0;
  let m: RegExpExecArray | null;
  let first = true;
  while ((m = TOKEN.exec(line)) && m[0] !== "") {
    const [text, comment, str, lit, num, ident, punct, space] = m;
    const next = line.slice(TOKEN.lastIndex).trimStart()[0];
    let cls: string | null = null;
    if (comment) cls = "tk-comment";
    else if (str) cls = next === ":" ? "tk-key" : "tk-str";
    else if (lit) cls = "tk-lit";
    else if (num) cls = "tk-num";
    else if (ident) {
      if (/^[A-Z]/.test(ident) && next === "(") cls = "tk-comp";
      else if (next === ":") cls = "tk-key";
      else if (first && next === "=") cls = "tk-def";
      else cls = "tk-ref";
    } else if (punct) cls = "tk-punct";
    if (!space) first = false;
    out.push(
      cls ? (
        <span key={out.length} className={cls}>
          {text}
        </span>
      ) : (
        <Fragment key={out.length}>{text}</Fragment>
      ),
    );
  }
  return out;
}

const Line = memo(function Line({ n, text, caret }: { n: number; text: string; caret: boolean }) {
  return (
    <div className="st-code-line">
      <span className="st-code-no" aria-hidden="true">
        {n}
      </span>
      <code>
        {text ? highlightLine(text) : " "}
        {caret ? <span className="st-caret" aria-hidden="true" /> : null}
      </code>
    </div>
  );
});

export function CodeView({ text, streaming, label }: { text: string; streaming?: boolean; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const lines = text.length ? text.split("\n") : [];

  useEffect(() => {
    const el = ref.current;
    if (el && streaming) el.scrollTop = el.scrollHeight;
  }, [text, streaming]);

  return (
    <div ref={ref} className="st-code" role="region" aria-label={label} tabIndex={0} data-streaming={streaming || undefined}>
      {lines.map((l, i) => (
        <Line key={i} n={i + 1} text={l} caret={!!streaming && i === lines.length - 1} />
      ))}
    </div>
  );
}
