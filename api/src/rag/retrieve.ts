// @ts-nocheck
import { prisma } from "../db.js";
import {
  applyFeedbackNudge,
  rankJobs,
  type RankJob,
  type RankProfile,
} from "../ranking/rank.js";
import { buildProfileQueryText, embedText, vectorLiteral } from "./embeddings.js";
import { reciprocalRankFusion } from "./rrf.js";

export type RetrievedJob = RankJob & {
  applyUrl: string;
  source: string;
  postedAt: Date | null;
};

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string");
}

export function profileFromDb(row: {
  preferredRoles: unknown;
  preferredSkills: unknown;
  excludedSkills: unknown;
  preferredResponsibilities: unknown;
  excludedResponsibilities: unknown;
  careerGoals: unknown;
  location: string | null;
  workMode: string | null;
  experience: string | null;
  currentRole?: string | null;
}): RankProfile & { currentRole?: string | null } {
  return {
    currentRole: row.currentRole,
    preferredRoles: asStringArray(row.preferredRoles),
    preferredSkills: asStringArray(row.preferredSkills),
    excludedSkills: asStringArray(row.excludedSkills),
    preferredResponsibilities: asStringArray(row.preferredResponsibilities),
    excludedResponsibilities: asStringArray(row.excludedResponsibilities),
    careerGoals: asStringArray(row.careerGoals),
    location: row.location,
    workMode: row.workMode,
    experience: row.experience,
  };
}

export async function hybridRetrieve(
  profile: RankProfile & { currentRole?: string | null },
  limit = 30,
): Promise<RetrievedJob[]> {
  const queryText = buildProfileQueryText(profile);
  const queryEmbedding = await embedText(queryText);
  const literal = vectorLiteral(queryEmbedding);

  const vectorRows = await prisma.$queryRawUnsafe<Array<{ job_id: string }>>(
    `SELECT je.job_id
     FROM job_embeddings je
     INNER JOIN jobs j ON j.id = je.job_id
     WHERE j.is_active = true
     ORDER BY je.embedding <=> $1::vector
     LIMIT $2`,
    literal,
    limit,
  );

  const terms = [
    ...profile.preferredRoles,
    ...profile.preferredSkills,
    ...profile.preferredResponsibilities,
    ...profile.careerGoals,
  ]
    .flatMap((t) => t.split(/\s+/))
    .map((t) => t.replace(/[^a-zA-Z0-9+#.-]/g, "").trim())
    .filter((t) => t.length > 1)
    .slice(0, 12);

  const ftsQuery = terms.map((t) => `${t}:*`).join(" | ");

  let ftsRows: Array<{ id: string }> = [];
  if (ftsQuery) {
    ftsRows = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM jobs
      WHERE is_active = true
        AND search_vector @@ to_tsquery('english', ${ftsQuery})
      ORDER BY ts_rank(search_vector, to_tsquery('english', ${ftsQuery})) DESC
      LIMIT ${limit}
    `;
  }

  const fused = reciprocalRankFusion([
    vectorRows.map((r) => r.job_id),
    ftsRows.map((r) => r.id),
  ]);

  const ids = fused.slice(0, limit).map((f) => f.id);
  if (ids.length === 0) return [];

  const jobs = await prisma.job.findMany({
    where: { id: { in: ids }, isActive: true },
  });

  const byId = new Map(jobs.map((j) => [j.id, j]));
  return ids
    .map((id) => byId.get(id))
    .filter((j): j is NonNullable<typeof j> => Boolean(j))
    .map((j) => ({
      id: j.id,
      title: j.title,
      company: j.company,
      description: j.description,
      location: j.location,
      workMode: j.workMode,
      experience: j.experience,
      skills: asStringArray(j.skills),
      applyUrl: j.applyUrl,
      source: j.source,
      postedAt: j.postedAt,
    }));
}

export async function retrieveAndRank(
  userId: string,
  profile: RankProfile & { currentRole?: string | null },
  topN = 10,
) {
  const candidates = await hybridRetrieve(profile, 30);
  const ranked = rankJobs(profile, candidates);

  const feedback = await prisma.feedback.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  const latestByJob = new Map<string, string>();
  for (const f of feedback) {
    if (!latestByJob.has(f.jobId)) latestByJob.set(f.jobId, f.feedbackType);
  }

  const nudged = ranked
    .map((r) => ({
      ...r,
      totalScore: applyFeedbackNudge(r.totalScore, latestByJob.get(r.jobId)),
    }))
    .sort((a, b) => b.totalScore - a.totalScore)
    .slice(0, topN);

  const jobMap = new Map(candidates.map((j) => [j.id, j]));
  return nudged
    .map((r) => {
      const job = jobMap.get(r.jobId);
      if (!job) return null;
      return { rank: r, job };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
}
