// @ts-nocheck
import { prisma } from "../db.js";

function serializeJob(job: {
  id: string;
  source: string;
  title: string;
  company: string;
  description: string;
  location: string | null;
  workMode: string | null;
  experience: string | null;
  skills: unknown;
  applyUrl: string;
  postedAt: Date | null;
  isActive: boolean;
}) {
  return {
    id: job.id,
    source: job.source,
    title: job.title,
    company: job.company,
    description: job.description,
    location: job.location,
    workMode: job.workMode,
    experience: job.experience,
    skills: Array.isArray(job.skills) ? job.skills : [],
    applyUrl: job.applyUrl,
    postedAt: job.postedAt,
    isActive: job.isActive,
  };
}

export async function listJobs(limit = 20, offset = 0) {
  const [items, total] = await Promise.all([
    prisma.job.findMany({
      where: { isActive: true },
      orderBy: { postedAt: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.job.count({ where: { isActive: true } }),
  ]);
  return { total, items: items.map(serializeJob) };
}

export async function getJobById(jobId: string, userId?: string) {
  const job = await prisma.job.findFirst({
    where: { id: jobId, isActive: true },
  });
  if (!job) return null;
  const serialized = serializeJob(job);
  if (!userId) return serialized;
  return serialized;
}

export async function searchJobsText(query: string, limit = 10) {
  const jobs = await prisma.job.findMany({
    where: {
      isActive: true,
      OR: [
        { title: { contains: query, mode: "insensitive" } },
        { company: { contains: query, mode: "insensitive" } },
        { description: { contains: query, mode: "insensitive" } },
      ],
    },
    take: limit,
    orderBy: { postedAt: "desc" },
  });
  return jobs.map(serializeJob);
}

export async function compareJobs(jobIds: string[]) {
  const jobs = await prisma.job.findMany({
    where: { id: { in: jobIds }, isActive: true },
  });
  return jobs.map(serializeJob);
}
