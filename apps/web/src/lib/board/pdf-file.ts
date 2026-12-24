/** A PDF made of pictures, one on each page (D-081). Written by hand: it takes sixty lines. */
export type PdfPage = { jpeg: Uint8Array; width: number; height: number };

/** The long side of A4, in points. */
const LONG = 842;

export function pdfOf(pages: readonly PdfPage[]): Uint8Array<ArrayBuffer> {
  const text = new TextEncoder();
  const parts: Uint8Array[] = [];
  const starts: number[] = [];
  let length = 0;
  const put = (b: Uint8Array | string) => {
    const bytes = typeof b === "string" ? text.encode(b) : b;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (n: number, body: () => void) => {
    starts[n] = length;
    put(`${n} 0 obj\n`);
    body();
    put("\nendobj\n");
  };
  // The second line tells programs that this file is not only text.
  put("%PDF-1.4\n");
  put(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const page = (i: number) => 3 + i * 3;
  object(1, () => put("<</Type/Catalog/Pages 2 0 R>>"));
  object(2, () =>
    put(
      `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${page(i)} 0 R`).join(" ")}]>>`,
    ),
  );
  pages.forEach((p, i) => {
    const n = page(i);
    const scale = LONG / Math.max(p.width, p.height);
    const [w, h] = [p.width * scale, p.height * scale].map((v) => v.toFixed(2));
    object(n, () =>
      put(
        `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Contents ${n + 1} 0 R/Resources<</XObject<</P ${n + 2} 0 R>>>>>>`,
      ),
    );
    const draw = `q ${w} 0 0 ${h} 0 0 cm /P Do Q`;
    object(n + 1, () => put(`<</Length ${draw.length}>>stream\n${draw}\nendstream`));
    object(n + 2, () => {
      put(
        `<</Type/XObject/Subtype/Image/Width ${p.width}/Height ${p.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.jpeg.length}>>stream\n`,
      );
      put(p.jpeg);
      put("\nendstream");
    });
  });
  const table = length;
  put(`xref\n0 ${starts.length}\n0000000000 65535 f \n`);
  for (const s of starts.slice(1)) put(`${String(s).padStart(10, "0")} 00000 n \n`);
  put(`trailer<</Size ${starts.length}/Root 1 0 R>>\nstartxref\n${table}\n%%EOF`);
  const out = new Uint8Array(length);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
