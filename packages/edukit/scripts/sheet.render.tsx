/**
 * Xuất "picture sheet" PNG để soát tranh bằng mắt.
 *   cd packages/edukit && SHEET_OUT=../../tmp/sheet.png SHEET_KEYS=cat,dog npx vitest run --config scripts/sheet.config.ts
 * SHEET_KEYS bỏ trống = mọi PICTURE_KEYS. Ô ghi "EMOJI" = khoá còn dùng emoji hệ thống (chưa có tranh SVG).
 * SHEET_SIZE = cỡ mỗi hình (mặc định 112).
 */
import { it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { PICTURE_KEYS, PictureGlyph } from "../src/pictures";

it("render sheet", async () => {
  const keys = (process.env.SHEET_KEYS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const list = keys.length ? keys : [...PICTURE_KEYS];
  const S = Number(process.env.SHEET_SIZE || 112);
  const out = process.env.SHEET_OUT || "sheet.png";
  const cols = Math.min(list.length, Number(process.env.SHEET_COLS || 8));
  const cw = S + 24;
  const ch = S + 40;
  const rows = Math.ceil(list.length / cols);
  const cells = list.map((k, i) => {
    const x = (i % cols) * cw;
    const y = Math.floor(i / cols) * ch;
    let html = renderToStaticMarkup(<PictureGlyph name={k} size={S} />);
    let inner = "";
    const m = html.match(/<svg[\s\S]*<\/svg>/);
    if (m) {
      inner = m[0]
        .replace(/var\(--[\w-]+,\s*(#[0-9a-fA-F]{3,8}|[a-z]+)\)/g, "$1")
        .replace(/id="([^"]+)"/g, `id="c${i}_$1"`)
        .replace(/url\(#/g, `url(#c${i}_`)
        .replace(/href="#/g, `href="#c${i}_`)
        .replace(/<svg /, `<svg x="${x + 12}" y="${y + 8}" width="${S}" height="${S}" `)
        .replace(/ width="100%" height="100%"/, "");
    } else {
      inner = `<text x="${x + cw / 2}" y="${y + S / 2 + 8}" font-size="18" text-anchor="middle" fill="#D92D20" font-family="sans-serif">EMOJI</text>`;
    }
    return `<rect x="${x + 4}" y="${y + 2}" width="${cw - 8}" height="${ch - 6}" rx="14" fill="#FFF8EC"/>${inner}<text x="${x + cw / 2}" y="${y + S + 30}" font-size="14" text-anchor="middle" fill="#1F2A44" font-family="sans-serif">${k}</text>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * cw}" height="${rows * ch}"><rect width="100%" height="100%" fill="#fff"/>${cells.join("")}</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(out);
  console.log(`sheet → ${out} (${list.length} keys)`);
});
