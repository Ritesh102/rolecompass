// @ts-nocheck
import { describe, expect, it } from "vitest";
import { explanationSchema, profileUpdateSchema } from "./profile.js";

describe("profileUpdateSchema", () => {
  it("accepts valid updates", () => {
    const parsed = profileUpdateSchema.parse({
      preferredSkills: ["TypeScript"],
      excludedSkills: ["Java"],
      workMode: "remote",
    });
    expect(parsed.preferredSkills).toEqual(["TypeScript"]);
  });

  it("rejects invalid work mode", () => {
    expect(() => profileUpdateSchema.parse({ workMode: "moon" })).toThrow();
  });
});

describe("explanationSchema", () => {
  it("validates grounded explanation shape", () => {
    const parsed = explanationSchema.parse({
      summary: "Strong backend match",
      matched_skills: ["Node.js"],
      matched_responsibilities: ["APIs"],
      potential_mismatches: [],
      evidence: ["Node.js services"],
    });
    expect(parsed.matched_skills).toHaveLength(1);
  });
});
