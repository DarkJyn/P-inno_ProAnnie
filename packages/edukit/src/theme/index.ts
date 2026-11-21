import { createElement, type ReactNode } from "react";
import "./fonts.css";
import "./tokens.css";

export const annieStates = ["idle", "listening", "thinking", "speaking", "happy"] as const;
export type AnnieState = (typeof annieStates)[number];

/** Wraps children in `.ek-root`, which scopes all `--ek-*` tokens and base kid typography. */
export function EduThemeProvider({ children }: { children: ReactNode }) {
  return createElement("div", { className: "ek-root" }, children);
}
