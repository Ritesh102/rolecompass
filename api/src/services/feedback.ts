// @ts-nocheck
import { prisma } from "../db.js";

export async function recordFeedback(
  userId: string,
  jobId: string,
  feedbackType: "like" | "not_interested" | "save",
  reason?: string,
) {
  const job = await prisma.job.findFirst({ where: { id: jobId, isActive: true } });
  if (!job) {
    return { ok: false as const, error: "Job not found" };
  }

  const row = await prisma.feedback.create({
    data: {
      userId,
      jobId,
      feedbackType,
      reason: reason ?? null,
    },
  });

  return { ok: true as const, feedback: row };
}

export async function saveJob(userId: string, jobId: string) {
  return recordFeedback(userId, jobId, "save");
}

export async function unsaveJob(userId: string, jobId: string) {
  await prisma.feedback.deleteMany({
    where: { userId, jobId, feedbackType: "save" },
  });
  return { ok: true as const };
}
