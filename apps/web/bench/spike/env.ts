/** BẢN THỬ, dùng xong bỏ. */
import fs from "node:fs";
import path from "node:path";
export const env = Object.fromEntries(
  fs.readFileSync(path.resolve(__dirname, "../../../../.env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
export const save = (name: string, data: unknown) => fs.writeFileSync(path.resolve(__dirname, `${name}.json`), JSON.stringify(data, null, 2));
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function pool<T, R>(xs: T[], n: number, f: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const k = i++; out[k] = await f(xs[k]!); } }));
  return out;
}
