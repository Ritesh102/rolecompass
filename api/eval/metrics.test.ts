import { describe, expect, it } from "vitest";
import { mrr, ndcgAtK, precisionAtK, recallAtK } from "./metrics.js";

describe("eval metrics", () => {
  it("computes precision and recall", () => {
    expect(precisionAtK([true, false, true, false, true], 5)).toBeCloseTo(0.6);
    expect(recallAtK([true, false, true, false, true], 3, 5)).toBeCloseTo(1);
  });

  it("computes mrr and ndcg", () => {
    expect(mrr([false, true, false])).toBeCloseTo(0.5);
    expect(ndcgAtK([3, 2, 0, 0, 0], 5)).toBeGreaterThan(0.8);
  });
});
