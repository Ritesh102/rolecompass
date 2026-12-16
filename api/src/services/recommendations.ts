// @ts-nocheck
import { AI_VERSIONS } from "../ai/versions.js";
import { prisma } from "../db.js";
import { generateGroundedExplanations } from "../rag/explanations.js";
import { profileFromDb, retrieveAndRank } from "../rag/retrieve.js";
import { getOrCreateProfile } from "./profile.js";

export async function generateRecommendations(userId: string) {
  const profileRow = await getOrCreateProfile(userId);
  const profile = profileFromDb(profileRow);
  const ranked = await retrieveAndRank(userId, profile, 8);
  const explanations = await generateGroundedExplanations(profile, ranked);

  await prisma.recommendation.deleteMany({ where: { userId } });

  const created = [];
  for (const item of ranked) {
    const explanation = explanations.get(item.job.id) ?? {
      summary: "Matched from retrieved job data.",
      matched_skills: item.rank.matchedSkills,
      matched_responsibilities: item.rank.matchedResponsibilities,
      potential_mismatches: item.rank.potentialMismatches,
      evidence: [],
    };

    const row = await prisma.recommendation.create({
      data: {
        userId,
        jobId: item.job.id,
        matchScore: item.rank.totalScore,
        explanation,
        modelVersion: AI_VERSIONS.model,
        promptVersion: AI_VERSIONS.explanationPromptVersion,
        rankingVersion: AI_VERSIONS.rankingVersion,
      },
      include: { job: true },
    });
    created.push(row);
  }

  return created.map(serializeRecommendation);
}

export function serializeRecommendation(row: {
  id: string;
  userId: string;
  jobId: string;
  matchScore: number;
  explanation: unknown;
  createdAt: Date;
  job: {
    id: string;
    title: string;
    company: string;
    location: string | null;
    workMode: string | null;
    experience: string | null;
    applyUrl: string;
    source: string;
    description: string;
    skills: unknown;
  };
}) {
  return {
    id: row.id,
    userId: row.userId,
    jobId: row.jobId,
    matchScore: row.matchScore,
    explanation: row.explanation,
    createdAt: row.createdAt,
    job: {
      id: row.job.id,
      title: row.job.title,
      company: row.job.company,
      location: row.job.location,
      workMode: row.job.workMode,
      experience: row.job.experience,
      applyUrl: row.job.applyUrl,
      source: row.job.source,
      skills: Array.isArray(row.job.skills) ? row.job.skills : [],
    },
  };
}

export async function listRecommendations(userId: string) {
  const rows = await prisma.recommendation.findMany({
    where: { userId },
    include: { job: true },
    orderBy: { matchScore: "desc" },
  });
  return rows.map(serializeRecommendation);
}
