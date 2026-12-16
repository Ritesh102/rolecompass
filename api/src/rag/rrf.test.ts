// @ts-nocheck
import { describe, expect, it } from "vitest";
import { reciprocalRankFusion } from "./rrf.js";

describe("reciprocalRankFusion", () => {
  it("merges ranked lists", () => {
    const fused = reciprocalRankFusion([
      ["a", "b", "c"],
      ["b", "d", "a"],
    ]);
    expect(fused[0].id).toBe("b");
    expect(fused.map((f) => f.id)).toContain("a");
    expect(fused.map((f) => f.id)).toContain("d");
  });
});
