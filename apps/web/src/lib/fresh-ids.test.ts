import { describe, expect, it } from "vitest";
import { withFreshIds } from "./fresh-ids";

describe("withFreshIds", () => {
  it("gives new names and keeps together what belongs together", () => {
    let n = 0;
    const [box, label, arrow] = withFreshIds(
      [
        { id: "a", groupIds: ["g"], boundElements: [{ id: "b", type: "text" }, { id: "gone" }] },
        { id: "b", groupIds: ["g"], containerId: "a" },
        { id: "c", startBinding: { elementId: "a", gap: 4 }, endBinding: { elementId: "gone" } },
      ],
      () => `n${n++}`,
    ) as unknown as Record<string, unknown>[];
    expect([box!.id, label!.id, arrow!.id]).toEqual(["n0", "n1", "n2"]);
    expect(label!.containerId).toBe("n0");
    expect(box!.boundElements).toEqual([{ id: "n1", type: "text" }]);
    expect(box!.groupIds).toEqual(label!.groupIds);
    expect(box!.groupIds).not.toEqual(["g"]);
    expect(arrow!.startBinding).toEqual({ elementId: "n0", gap: 4 });
    expect(arrow!.endBinding).toBeNull();
  });
});
