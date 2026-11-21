/** Biểu tượng riêng của Studio (cùng họ nét tròn 2.5px với src/stage/icons.tsx). */
import type { ReactElement, SVGProps } from "react";

export type StudioIconName =
  | "send"
  | "stop"
  | "play"
  | "pause"
  | "prev"
  | "next"
  | "code"
  | "copy"
  | "check"
  | "x"
  | "sparkle"
  | "panel"
  | "flask"
  | "wifi-off"
  | "clock"
  | "volume"
  | "volume-off";

const PATHS: Record<StudioIconName, ReactElement> = {
  send: <path d="M5 12h13M12 5.5 18.5 12 12 18.5" />,
  stop: <rect x="6.5" y="6.5" width="11" height="11" rx="2.5" />,
  play: <path d="M8 5.5v13l10.5-6.5z" />,
  pause: <path d="M8.5 5.5v13M15.5 5.5v13" />,
  prev: <path d="M15 5.5 8.5 12 15 18.5" />,
  next: <path d="m9 5.5 6.5 6.5L9 18.5" />,
  code: <path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5M13.5 5l-3 14" />,
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
      <path d="M15.5 8.5v-1a3 3 0 0 0-3-3h-6a3 3 0 0 0-3 3v6a3 3 0 0 0 3 3h1" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  sparkle: <path d="M12 3.5c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7ZM19 16.5c.2 1.6.9 2.3 2.5 2.5-1.6.2-2.3.9-2.5 2.5-.2-1.6-.9-2.3-2.5-2.5 1.6-.2 2.3-.9 2.5-2.5Z" />,
  panel: (
    <>
      <rect x="3" y="4.5" width="18" height="15" rx="3" />
      <path d="M14.5 4.5v15" />
    </>
  ),
  flask: <path d="M9.5 3.5h5M10.5 3.5v6L5 18.5a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5.5-9v-6M8 15h8" />,
  "wifi-off": <path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M12 20h.01M5 12.6a10 10 0 0 1 3.2-2M19 12.6a10 10 0 0 0-6-2.5M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-8.6-3.7" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  volume: <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />,
  "volume-off": <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM16 9.5l5 5M21 9.5l-5 5" />,
};

export function SIcon({ name, size = 20, ...rest }: { name: StudioIconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}
