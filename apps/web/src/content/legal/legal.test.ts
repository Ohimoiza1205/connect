import { describe, expect, it } from "vitest";
import { compareVersions, getLegalDoc, legalDocs } from "./index";
import type { LegalBlock } from "./types";

const text = (blocks: LegalBlock[]) =>
  blocks.map((b) => (typeof b === "string" ? b : b.list.join(" "))).join(" ");

const allText = (slug: string) => {
  const doc = getLegalDoc(slug);
  if (!doc) throw new Error(`missing ${slug}`);
  return doc.sections.map((s) => `${s.heading} ${text(s.blocks)}`).join(" ");
};

describe("legal documents", () => {
  it("includes every policy the website needs (LEGAL_REQUIREMENTS section 2)", () => {
    expect(legalDocs.map((d) => d.slug).sort()).toEqual(
      ["acceptable-use", "community-guidelines", "cookies", "privacy", "terms"].sort(),
    );
  });

  it.each(legalDocs.map((d) => [d.slug, d] as const))(
    "%s is marked as an unreviewed draft with a version and date (WEB-01)",
    (_slug, doc) => {
      expect(doc.reviewed).toBe(false);
      expect(doc.version).toMatch(/draft/i);
      expect(doc.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(doc.effective).toBeNull();
      const ids = doc.sections.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    },
  );

  it.each(legalDocs.map((d) => [d.slug] as const))(
    "%s makes no fabricated claims (WEB-02) and uses no em dashes",
    (slug) => {
      const body = allText(slug);
      expect(body).not.toMatch(/\b(SOC ?2|ISO ?27001|HIPAA certified|GDPR compliant|certified)\b/i);
      expect(body).not.toMatch(/\b(Inc\.|LLC|Ltd\.?|GmbH)\b/);
      expect(body).not.toContain("\u2014");
    },
  );

  it("states the minimum age of 12 and parental involvement (D-012)", () => {
    expect(allText("privacy")).toMatch(/at least 12/);
    expect(allText("terms")).toMatch(/at least 12 years old/);
    expect(allText("terms")).toMatch(/parent or guardian/);
  });

  it("promises no locked features (D-011)", () => {
    expect(allText("terms")).toMatch(/No feature will be locked behind a paid plan/);
  });

  it("returns undefined for unknown slugs", () => {
    expect(getLegalDoc("nope")).toBeUndefined();
  });
});

describe("policy versions", () => {
  it("compares versions by number", () => {
    expect(compareVersions("0.9", "0.12 (draft)")).toBeLessThan(0);
    expect(compareVersions("0.13 (draft)", "0.13")).toBe(0);
    expect(compareVersions("1.0", "0.13")).toBeGreaterThan(0);
  });

  it("never asks people to accept a version newer than the current one", () => {
    for (const doc of legalDocs) {
      if (doc.reacceptFrom)
        expect(compareVersions(doc.reacceptFrom, doc.version)).toBeLessThanOrEqual(0);
      if (doc.reacceptFrom === undefined) continue;
      expect(doc.changes?.length ?? 0).toBeGreaterThan(0);
    }
  });
});
