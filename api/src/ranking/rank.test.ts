// @ts-nocheck
import { describe, expect, it } from "vitest";
import {
  applyFeedbackNudge,
  rankJobs,
  violatesHardExclusions,
  type RankJob,
  type RankProfile,
} from "./rank.js";
import { DEFAULT_RANKING_WEIGHTS, assertWeightsSumToOne } from "./weights.js";

const baseProfile: RankProfile = {
  preferredRoles: ["backend engineer"],
  preferredSkills: ["Node.js", "PostgreSQL", "TypeScript"],
  excludedSkills: ["PHP"],
  preferredResponsibilities: ["API development", "databases"],
  excludedResponsibilities: ["manual QA"],
  careerGoals: ["distributed systems"],
  location: "Remote",
  workMode: "remote",
  experience: "3 years",
};

const goodJob: RankJob = {
  id: "1",
  title: "Backend Engineer",
  company: "Acme",
  description:
    "Build API development services with Node.js, TypeScript and PostgreSQL. Work on distributed systems.",
  location: "Remote",
  workMode: "remote",
  experience: "3 years",
  skills: ["Node.js", "TypeScript", "PostgreSQL"],
};

const excludedJob: RankJob = {
  id: "2",
  title: "PHP Developer",
  company: "Legacy Co",
  description: "Maintain PHP monoliths and perform manual QA every sprint.",
  location: "Berlin",
  workMode: "onsite",
  experience: "5 years",
  skills: ["PHP", "MySQL"],
};

describe("ranking weights", () => {
  it("sums to one", () => {
    expect(() => assertWeightsSumToOne(DEFAULT_RANKING_WEIGHTS)).not.toThrow();
  });
});

describe("hard exclusions", () => {
  it("flags excluded skills", () => {
    expect(violatesHardExclusions(baseProfile, excludedJob)).toBe(true);
  });

  it("allows matching jobs", () => {
    expect(violatesHardExclusions(baseProfile, goodJob)).toBe(false);
  });
});

describe("rankJobs", () => {
  it("ranks relevant jobs higher and drops exclusions", () => {
    const ranked = rankJobs(baseProfile, [goodJob, excludedJob]);
    expect(ranked).toHaveLength(1);
    expect(ranked[0].jobId).toBe("1");
    expect(ranked[0].totalScore).toBeGreaterThan(0.5);
    expect(ranked[0].matchedSkills).toContain("Node.js");
  });

  it("returns matched responsibilities", () => {
    const ranked = rankJobs(baseProfile, [goodJob]);
    expect(ranked[0].matchedResponsibilities.length).toBeGreaterThan(0);
  });
});

describe("feedback nudge", () => {
  it("boosts likes slightly without hard exclusion", () => {
    expect(applyFeedbackNudge(0.7, "like")).toBeCloseTo(0.75);
    expect(applyFeedbackNudge(0.7, "not_interested")).toBeCloseTo(0.62);
  });
});
