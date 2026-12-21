import { describe, expect, it } from "vitest";
import { cleanFileName, contentDisposition, detectType } from "./files";

const bytes = (...parts: (string | number[])[]) =>
  new Uint8Array(
    parts.flatMap((p) => (typeof p === "string" ? Array.from(p, (c) => c.charCodeAt(0)) : p)),
  );

describe("upload type checks", () => {
  it("accepts the types classes need, by content", () => {
    expect(detectType(bytes("%PDF-1.7 ..."), "notes.pdf")).toBe("application/pdf");
    expect(detectType(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]), "a.png")).toBe(
      "image/png",
    );
    expect(detectType(bytes([0xff, 0xd8, 0xff, 0xe0]), "photo.JPG")).toBe("image/jpeg");
    expect(detectType(bytes("GIF89a"), "x.gif")).toBe("image/gif");
    expect(detectType(bytes("RIFF", [0, 0, 0, 0], "WEBPVP8 "), "x.webp")).toBe("image/webp");
    expect(
      detectType(bytes([0x50, 0x4b, 3, 4], "....[Content_Types].xml"), "essay.docx"),
    ).toContain("wordprocessingml");
    expect(detectType(bytes("name,score\nAda,9\n"), "scores.csv")).toBe("text/csv");
    expect(detectType(new TextEncoder().encode("héllo"), "readme.txt")).toBe("text/plain");
  });

  it("refuses files whose content does not match, and types we do not take", () => {
    expect(detectType(bytes("MZ\x90\x00"), "game.exe")).toBeNull();
    expect(detectType(bytes("MZ\x90\x00"), "homework.pdf")).toBeNull();
    expect(detectType(bytes("%PDF-1.7"), "trick.html")).toBeNull();
    expect(detectType(bytes([0x50, 0x4b, 3, 4], "payload"), "archive.zip")).toBeNull();
    expect(detectType(bytes([0x50, 0x4b, 3, 4], "no content types"), "fake.docx")).toBeNull();
    expect(detectType(bytes("<script>alert(1)</script>"), "page.html")).toBeNull();
    expect(detectType(bytes("a", [0], "b"), "binary.txt")).toBeNull();
    expect(detectType(bytes([0xc3, 0x28]), "bad.txt")).toBeNull();
    expect(detectType(new Uint8Array(), "empty.txt")).toBeNull();
  });

  it("cleans file names and builds safe download headers", () => {
    expect(cleanFileName("C:\\Users\\me\\report.pdf")).toBe("report.pdf");
    expect(cleanFileName("../../etc/passwd")).toBe("passwd");
    expect(cleanFileName('a"b<c>.txt')).toBe("abc.txt");
    expect(cleanFileName("")).toBe("file");
    const long = cleanFileName(`${"x".repeat(200)}.pdf`);
    expect(long).toHaveLength(120);
    expect(long.endsWith(".pdf")).toBe(true);
    expect(contentDisposition('résumé "1".pdf', false)).toBe(
      `attachment; filename="r_sum_ _1_.pdf"; filename*=UTF-8''r%C3%A9sum%C3%A9%20%221%22.pdf`,
    );
  });
});
