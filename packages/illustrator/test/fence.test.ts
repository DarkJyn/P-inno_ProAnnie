import { expect, test } from "vitest";
import { stripFences, closeOpenConstructs } from "../src/index";
import { collect, fromArray } from "./stub";

const body = `root = Scene("A", [d])\nd = Dots(3)`;

test.each([
  ["whole", ["```openui\n" + body + "\n```"]],
  ["fence split across chunks", ["`", "``op", "enui-lang\nroot = Sc", 'ene("A", [d])\nd = Dots(3)\n`', "``\n"]],
  ["char by char", [...("```\n" + body + "\n```")]],
  ["indented / CRLF fence", ["  ```openui\r\n" + body + "\r\n```\r\n"]],
  ["no fence", [body]],
])("stripFences: %s", async (_n, chunks) => {
  const out = (await collect(stripFences(fromArray(chunks)))).join("");
  expect(out.replace(/\r/g, "").trim()).toBe(body);
});

test("stripFences streams non-fence lines without waiting for newline", async () => {
  const out = await collect(stripFences(fromArray(["root = Sc", "ene(1)"])));
  expect(out).toEqual(["root = Sc", "ene(1)"]);
});

test("stripFences keeps backticks inside a line", async () => {
  const out = (await collect(stripFences(fromArray(['d = Dots(1, "a ``` b")'])))).join("");
  expect(out).toBe('d = Dots(1, "a ``` b")');
});

test("stripFences flushes a held partial line that is not a fence", async () => {
  const out = (await collect(stripFences(fromArray(["x = 1\n", "``"])))).join("");
  expect(out).toBe("x = 1\n``");
});

test("closeOpenConstructs closes strings and brackets, ignores comments", () => {
  expect(closeOpenConstructs(`d = Dots(3, ["a", "b`)).toBe(`"])\n`);
  expect(closeOpenConstructs(`x = 1 // (unclosed in comment`)).toBe(`\n`);
  expect(closeOpenConstructs(`s = Dots('it\\'s (`)).toBe(`')\n`);
  expect(closeOpenConstructs(`o = {a: [1, (2`)).toBe(`)]}\n`);
  expect(closeOpenConstructs(`ok = Dots(1)`)).toBe(`\n`);
});
