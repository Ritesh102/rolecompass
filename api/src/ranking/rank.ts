// @ts-nocheck
import { includesPhrase, normalizeKey } from "../utils/text.js";
import {
  DEFAULT_RANKING_WEIGHTS,
  assertWeightsSumToOne,
  type RankingWeights,
} from "./weights.js";

export type RankProfile = {
  preferredRoles: string[];
  preferredSkills: string[];
  excludedSkills: string[];
  preferredResponsibilities: string[];
  excludedResponsibilities: string[];
  careerGoals: string[];
  location: string | null;
  workMode: string | null;
  experience: string | null;
};

export type RankJob = {
  id: string;
  title: string;
  company: string;
  description: string;
  location: string | null;
  workMode: string | null;
  experience: string | null;
  skills: string[];
};

export type RankResult = {
  jobId: string;
  totalScore: number;
  matchedSkills: string[];
  matchedResponsibilities: string[];
  potentialMismatches: string[];
  components: {
    skillAlignment: number;
    responsibilityAlignment: number;
    careerGoalAlignment: number;
    locationWorkAlignment: number;
    experienceAlignment: number;
  };
};

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function matchList(preferred: string[], haystack: string): string[] {
  return preferred.filter((item) => includesPhrase(haystack, item));
}

function skillScore(preferred: string[], jobSkills: string[], description: string): {
  score: number;
  matched: string[];
} {
  if (preferred.length === 0) return { score: 0.5, matched: [] };
  const corpus = `${jobSkills.join(" ")} ${description}`;
  const matched = matchList(preferred, corpus);
  return { score: clamp01(matched.length / preferred.length), matched };
}

function responsibilityScore(preferred: string[], description: string): {
  score: number;
  matched: string[];
} {
  if (preferred.length === 0) return { score: 0.5, matched: [] };
  const matched = matchList(preferred, description);
  return { score: clamp01(matched.length / preferred.length), matched };
}

function goalScore(goals: string[], roles: string[], job: RankJob): number {
  const corpus = `${job.title} ${job.description}`;
  const items = [...goals, ...roles];
  if (items.length === 0) return 0.5;
  const hits = items.filter((item) => includesPhrase(corpus, item)).length;
  return clamp01(hits / items.length);
}

function locationWorkScore(profile: RankProfile, job: RankJob): number {
  let score = 0.5;
  if (profile.workMode && profile.workMode !== "any" && job.workMode) {
    score = normalizeKey(profile.workMode) === normalizeKey(job.workMode) ? 1 : 0.2;
  }
  if (profile.location && job.location) {
    const locMatch =
      includesPhrase(job.location, profile.location) ||
      includesPhrase(profile.location, job.location) ||
      (normalizeKey(job.workMode ?? "") === "remote" &&
        includesPhrase(profile.location, "remote"));
    score = clamp01((score + (locMatch ? 1 : 0.25)) / 2);
  }
  return score;
}

function experienceScore(profileExp: string | null, jobExp: string | null): number {
  if (!profileExp || !jobExp || jobExp === "Not specified") return 0.5;
  if (includesPhrase(jobExp, profileExp) || includesPhrase(profileExp, jobExp)) return 1;
  const profileYears = profileExp.match(/(\d+)/);
  const jobYears = jobExp.match(/(\d+)/);
  if (profileYears && jobYears) {
    const diff = Math.abs(Number(profileYears[1]) - Number(jobYears[1]));
    return clamp01(1 - diff / 10);
  }
  return 0.4;
}

export function violatesHardExclusions(profile: RankProfile, job: RankJob): boolean {
  const corpus = `${job.title} ${job.skills.join(" ")} ${job.description}`;
  for (const skill of profile.excludedSkills) {
    if (includesPhrase(corpus, skill)) return true;
  }
  for (const resp of profile.excludedResponsibilities) {
    if (includesPhrase(job.description, resp)) return true;
  }
  if (
    profile.workMode &&
    profile.workMode !== "any" &&
    job.workMode &&
    normalizeKey(profile.workMode) !== normalizeKey(job.workMode) &&
    profile.workMode === "remote" &&
    job.workMode === "onsite"
  ) {
    return true;
  }
  return false;
}

export function rankJobs(
  profile: RankProfile,
  jobs: RankJob[],
  weights: RankingWeights = DEFAULT_RANKING_WEIGHTS,
): RankResult[] {
  assertWeightsSumToOne(weights);

  const results: RankResult[] = [];

  for (const job of jobs) {
    if (violatesHardExclusions(profile, job)) continue;

    const skills = skillScore(profile.preferredSkills, job.skills, job.description);
    const responsibilities = responsibilityScore(
      profile.preferredResponsibilities,
      job.description,
    );
    const careerGoalAlignment = goalScore(
      profile.careerGoals,
      profile.preferredRoles,
      job,
    );
    const locationWorkAlignment = locationWorkScore(profile, job);
    const experienceAlignment = experienceScore(profile.experience, job.experience);

    const totalScore = clamp01(
      skills.score * weights.skillAlignment +
        responsibilities.score * weights.responsibilityAlignment +
        careerGoalAlignment * weights.careerGoalAlignment +
        locationWorkAlignment * weights.locationWorkAlignment +
        experienceAlignment * weights.experienceAlignment,
    );

    const potentialMismatches: string[] = [];
    if (locationWorkAlignment < 0.4) {
      potentialMismatches.push("Location or work mode may not match preferences");
    }
    if (experienceAlignment < 0.4) {
      potentialMismatches.push("Experience level may not align");
    }
    for (const skill of profile.preferredSkills) {
      if (!skills.matched.includes(skill)) {
        // only flag a few missing preferred skills
      }
    }
    const missingPreferred = profile.preferredSkills.filter(
      (s) => !skills.matched.includes(s),
    );
    if (missingPreferred.length > 0 && missingPreferred.length <= 3) {
      potentialMismatches.push(`Missing preferred skills: ${missingPreferred.join(", ")}`);
    } else if (missingPreferred.length > 3) {
      potentialMismatches.push(
        `Several preferred skills not clearly mentioned (${missingPreferred.length})`,
      );
    }

    results.push({
      jobId: job.id,
      totalScore,
      matchedSkills: skills.matched,
      matchedResponsibilities: responsibilities.matched,
      potentialMismatches,
      components: {
        skillAlignment: skills.score,
        responsibilityAlignment: responsibilities.score,
        careerGoalAlignment,
        locationWorkAlignment,
        experienceAlignment,
      },
    });
  }

  return results.sort((a, b) => b.totalScore - a.totalScore);
}

export function applyFeedbackNudge(
  score: number,
  feedbackType: string | undefined,
): number {
  if (feedbackType === "like" || feedbackType === "save") {
    return clamp01(score + 0.05);
  }
  if (feedbackType === "not_interested") {
    return clamp01(score - 0.08);
  }
  return score;
}
