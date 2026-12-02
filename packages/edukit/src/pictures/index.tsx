import type { CSSProperties, ReactElement } from "react";
import { ART } from "./art";
import { ART_CREATURES } from "./art-creatures";
import { ART_EXTRA } from "./art-extra";
import { ART_KITCHEN } from "./art-kitchen";
import { ART_PEOPLE } from "./art-people";
import { ART_TRAVEL } from "./art-travel";
import { ART_WORLD } from "./art-world";

/** Mọi tranh SVG vẽ tay (v2 + v3). Khoá có tranh ở đây luôn thắng emoji. */
const ALL_ART: Record<string, () => ReactElement> = { ...ART, ...ART_CREATURES, ...ART_KITCHEN, ...ART_WORLD, ...ART_TRAVEL, ...ART_PEOPLE, ...ART_EXTRA };

/**
 * Thư viện hình nội bộ của EduKit (không tải ảnh mạng).
 * Mỗi khoá ổn định → tranh SVG vẽ tay (art.tsx v2 + art-*.tsx v3). Không còn khoá nào dùng emoji hệ thống;
 * emoji chỉ hiện khi LLM tự viết thẳng một emoji lạ.
 * Khoá viết thường, nối bằng "-". Khoá lạ → hình dấu hỏi dễ thương.
 */
import { PICTURE_CATEGORIES, canonicalPictureKey, normalizePictureKey } from "./keys";

export { PICTURE_CATEGORIES, PICTURE_KEYS, normalizePictureKey, isKnownPicture, type PictureCategory } from "./keys";

const MAP: Record<string, string> = Object.assign({}, ...Object.values(PICTURE_CATEGORIES));
for (const k of Object.keys(MAP)) if (ALL_ART[k]) MAP[k] = `svg:${k}`;

const PICTO_RE = /\p{Extended_Pictographic}/u;

/** Khoá → nguồn hình ("emoji" | "svg:<tên>" | null nếu không biết). */
export function resolvePicture(raw: unknown): string | null {
  const key = canonicalPictureKey(raw);
  if (key) return MAP[key] ?? null;
  // LLM lỡ viết thẳng emoji → dùng luôn
  if (normalizePictureKey(raw) && PICTO_RE.test(String(raw)) && String(raw).length <= 16) return String(raw).trim();
  return null;
}

const INK = "var(--ek-color-ink, #1F2A44)";

const SVGS: Record<string, () => ReactElement> = {
  ...ART,
  unknown: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="34" r="26" fill="var(--ek-color-secondary, #FFC93C)" />
      <circle cx="32" cy="34" r="26" fill="none" stroke={INK} strokeWidth="3" />
      <path d="M24 26c0-5 4-8 8.5-8S41 21 41 25.5c0 6-8 6.5-8 12.5" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <circle cx="33" cy="46" r="3.2" fill={INK} />
      <circle cx="19" cy="40" r="3" fill="var(--ek-color-accent, #FF8FB1)" opacity=".7" />
      <circle cx="45" cy="40" r="3" fill="var(--ek-color-accent, #FF8FB1)" opacity=".7" />
    </svg>
  ),
  circle: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="32" r="26" fill="var(--ek-color-cat-1, #FF6B6B)" stroke={INK} strokeWidth="3" />
    </svg>
  ),
  square: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <rect x="8" y="8" width="48" height="48" rx="3" fill="var(--ek-color-cat-2, #FFA94D)" stroke={INK} strokeWidth="3" />
    </svg>
  ),
  triangle: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <path d="M32 6L59 56H5z" fill="var(--ek-color-cat-3, #FFD43B)" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    </svg>
  ),
  rectangle: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <rect x="2" y="16" width="60" height="32" rx="3" fill="var(--ek-color-cat-4, #69DB7C)" stroke={INK} strokeWidth="3" />
    </svg>
  ),
  check: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="var(--ek-color-success, #15803D)" />
      <path d="M18 33l9 9 19-20" stroke="#fff" strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  cross: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="var(--ek-color-danger, #D92D20)" />
      <path d="M22 22l20 20M42 22L22 42" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
    </svg>
  ),
  ...ALL_ART,
};

export const EMOJI_FONT =
  '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla","Segoe UI Symbol",sans-serif';

/**
 * Glyph thuần (không animation), lấp đầy hộp `size` px. Dùng nội bộ trong mọi component.
 */
export function PictureGlyph({
  name,
  size = 64,
  title,
  style,
}: {
  name: unknown;
  size?: number;
  title?: string;
  style?: CSSProperties;
}) {
  const src = resolvePicture(name);
  const box: CSSProperties = {
    width: size,
    height: size,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flex: "none",
    lineHeight: 1,
    ...style,
  };
  const a11y = title ? { role: "img" as const, "aria-label": title } : { "aria-hidden": true as const };
  if (src && !src.startsWith("svg:")) {
    return (
      <span className="ek-glyph" data-picture={normalizePictureKey(name)} style={{ ...box, fontSize: size * 0.82, fontFamily: EMOJI_FONT }} {...a11y}>
        {src}
      </span>
    );
  }
  const Art = SVGS[src ? src.slice(4) : "unknown"] ?? SVGS.unknown;
  return (
    <span className="ek-glyph" data-picture={src ? normalizePictureKey(name) : "unknown"} data-art={src && ALL_ART[src.slice(4)] ? "v2" : undefined} style={box} {...a11y}>
      <Art />
    </span>
  );
}
