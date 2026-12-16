import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AI_VERSIONS } from "../src/ai/versions.js";
import { prisma } from "../src/db.js";
import { explanationSchema } from "../src/schemas/profile.js";
import { rankJobs, violatesHardExclusions } from "../src/ranking/rank.js";
import { EVAL_CASES } from "./cases.js";
import { mean, mrr, ndcgAtK, precisionAtK, recallAtK } from "./metrics.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function asSkills(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function gradeJob(
  job: { title: string; description: string; skills: string[] },
  relevantHints: string[],
): number {
  const corpus = `${job.title} ${job.skills.join(" ")} ${job.description}`.toLowerCase();
  const hits = relevantHints.filter((h) => corpus.includes(h.toLowerCase())).length;
  if (hits >= 3) return 3;
  if (hits === 2) return 2;
  if (hits === 1) return 1;
  return 0;
}

async function main() {
  const jobs = await prisma.job.findMany({
    where: { isActive: true },
    take: 500,
    orderBy: { updatedAt: "desc" },
  });

  if (jobs.length === 0) {
    console.error("No active jobs in the database. Run `npm run ingest` first.");
    process.exit(1);
  }

  const rankJobsInput = jobs.map((j) => ({
    id: j.id,
    title: j.title,
    company: j.company,
    description: j.description,
    location: j.location,
    workMode: j.workMode,
    experience: j.experience,
    skills: asSkills(j.skills),
  }));

  const precisions: number[] = [];
  const recalls: number[] = [];
  const ndcgs: number[] = [];
  const mrrs: number[] = [];
  let hardViolations = 0;
  let hardChecks = 0;
  let structuredOk = 0;
  let structuredTotal = 0;

  for (const testCase of EVAL_CASES) {
    const ranked = rankJobs(testCase.profile, rankJobsInput).slice(0, 5);
    const grades = ranked.map((r) => {
      const job = rankJobsInput.find((j) => j.id === r.jobId)!;
      return gradeJob(job, testCase.relevantHints);
    });
    const relevantFlags = grades.map((g) => g >= 2);
    const totalRelevant = rankJobsInput.filter(
      (j) => gradeJob(j, testCase.relevantHints) >= 2,
    ).length;

    precisions.push(precisionAtK(relevantFlags, 5));
    recalls.push(recallAtK(relevantFlags, Math.min(totalRelevant, 5), 5));
    ndcgs.push(ndcgAtK(grades, 5));
    mrrs.push(mrr(relevantFlags));

    for (const r of ranked) {
      const job = rankJobsInput.find((j) => j.id === r.jobId)!;
      hardChecks += 1;
      const corpus = `${job.title} ${job.skills.join(" ")} ${job.description}`.toLowerCase();
      const hintHit = testCase.hardExcludeHints.some((h) => corpus.includes(h.toLowerCase()));
      if (hintHit || violatesHardExclusions(testCase.profile, job)) {
        hardViolations += 1;
      }

      structuredTotal += 1;
      const explanation = {
        summary: `Match for ${testCase.id}`,
        matched_skills: r.matchedSkills,
        matched_responsibilities: r.matchedResponsibilities,
        potential_mismatches: r.potentialMismatches,
        evidence: r.matchedSkills.slice(0, 2),
      };
      if (explanationSchema.safeParse(explanation).success) structuredOk += 1;
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    versions: AI_VERSIONS,
    jobPoolSize: jobs.length,
    caseCount: EVAL_CASES.length,
    metrics: {
      precisionAt5: mean(precisions),
      recallAt5: mean(recalls),
      ndcgAt5: mean(ndcgs),
      mrr: mean(mrrs),
      hardConstraintViolationRate: hardChecks === 0 ? 0 : hardViolations / hardChecks,
      structuredOutputValidationRate: structuredTotal === 0 ? 0 : structuredOk / structuredTotal,
    },
  };

  const outDir = path.join(__dirname, "results");
  await mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `eval-${Date.now()}.json`);
  await writeFile(outPath, JSON.stringify(report, null, 2), "utf8");

  console.log(JSON.stringify(report, null, 2));
  console.log(`Wrote ${outPath}`);
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
