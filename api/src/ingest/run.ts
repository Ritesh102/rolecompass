// @ts-nocheck
import { prisma } from "../db.js";
import { fetchArbeitnowJobs, fetchRemotiveJobs } from "./fetchers.js";
import type { NormalizedJob } from "./normalize.js";

function duplicateKey(job: NormalizedJob): string {
  return `${job.company.toLowerCase()}|${job.title.toLowerCase()}|${(job.location ?? "").toLowerCase()}`;
}

export async function ingestJobs(): Promise<{
  fetched: number;
  upserted: number;
  deactivated: number;
  bySource: Record<string, number>;
}> {
  const [arbeitnow, remotive] = await Promise.all([
    fetchArbeitnowJobs(),
    fetchRemotiveJobs(),
  ]);

  const all = [...arbeitnow, ...remotive];
  const bySource: Record<string, number> = {
    arbeitnow: arbeitnow.length,
    remotive: remotive.length,
  };

  const seenKeys = new Set<string>();
  const activeExternalIds = new Map<string, Set<string>>();
  let upserted = 0;

  for (const job of all) {
    const key = duplicateKey(job);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    if (!activeExternalIds.has(job.source)) {
      activeExternalIds.set(job.source, new Set());
    }
    activeExternalIds.get(job.source)!.add(job.externalId);

    await prisma.job.upsert({
      where: {
        source_externalId: {
          source: job.source,
          externalId: job.externalId,
        },
      },
      create: {
        source: job.source,
        externalId: job.externalId,
        title: job.title,
        company: job.company,
        description: job.description,
        location: job.location,
        workMode: job.workMode,
        experience: job.experience,
        skills: job.skills,
        applyUrl: job.applyUrl,
        postedAt: job.postedAt,
        contentHash: job.contentHash,
        isActive: true,
      },
      update: {
        title: job.title,
        company: job.company,
        description: job.description,
        location: job.location,
        workMode: job.workMode,
        experience: job.experience,
        skills: job.skills,
        applyUrl: job.applyUrl,
        postedAt: job.postedAt,
        contentHash: job.contentHash,
        isActive: true,
      },
    });
    upserted += 1;
  }

  let deactivated = 0;
  for (const [source, ids] of activeExternalIds) {
    const stale = await prisma.job.findMany({
      where: {
        source,
        isActive: true,
        externalId: { notIn: [...ids] },
      },
      select: { id: true },
    });
    if (stale.length > 0) {
      await prisma.job.updateMany({
        where: { id: { in: stale.map((j) => j.id) } },
        data: { isActive: false },
      });
      deactivated += stale.length;
    }
  }

  return {
    fetched: all.length,
    upserted,
    deactivated,
    bySource,
  };
}

async function main() {
  const result = await ingestJobs();
  console.log(JSON.stringify({ ok: true, ...result }, null, 2));
  await prisma.$disconnect();
}

const isDirectRun =
  process.argv[1]?.includes("ingest/run") || process.argv[1]?.includes("ingest\\run");

if (isDirectRun) {
  main().catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
}
