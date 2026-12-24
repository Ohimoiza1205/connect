import { expect, it } from "vitest";
import { pdfOf } from "./pdf-file";

it("writes a file whose table points at its parts", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const pdf = Buffer.from(
    pdfOf([
      { jpeg, width: 1600, height: 900 },
      { jpeg, width: 900, height: 1600 },
    ]),
  );
  const text = pdf.toString("latin1");
  expect(text).toContain("/Count 2");
  const table = Number(/startxref\n(\d+)/.exec(text)![1]);
  expect(text.slice(table, table + 4)).toBe("xref");
  const starts = [...text.slice(table).matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
  expect(starts).toHaveLength(8);
  starts.forEach((s, i) => expect(text.slice(s, s + 7)).toBe(`${i + 1} 0 obj`));
});
