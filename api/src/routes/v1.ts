// @ts-nocheck
import { Router } from "express";
import rateLimitImport from "express-rate-limit";
import { runCareerAgent } from "../agent/run.js";
import { ingestJobs } from "../ingest/run.js";
import { generateMissingEmbeddings } from "../ingest/embed.js";
import { env } from "../config.js";
import { requireAuth, requireUser, type AuthedRequest } from "../middleware/auth.js";
import {
  chatRequestSchema,
  feedbackSchema,
  jobSearchSchema,
  profileUpdateSchema,
} from "../schemas/profile.js";
import { recordFeedback, saveJob, unsaveJob } from "../services/feedback.js";
import { getJobById, listJobs, searchJobsText } from "../services/jobs.js";
import { getOrCreateProfile, updateProfile } from "../services/profile.js";
import {
  generateRecommendations,
  listRecommendations,
} from "../services/recommendations.js";
import { cjsCallable } from "../utils/cjs.js";

export const v1Router = Router();

// Vercel/NodeNext resolve express-rate-limit as a namespace; unwrap at runtime.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rateLimit: any = cjsCallable(rateLimitImport as any);

const chatLimiter = rateLimit({
  windowMs: 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

const writeLimiter = rateLimit({
  windowMs: 60_000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

v1Router.post("/chat", requireAuth, chatLimiter, async (req: AuthedRequest, res, next) => {
  try {
    const body = chatRequestSchema.parse(req.body);
    const userId = requireUser(req);
    const result = await runCareerAgent(userId, body.message, body.conversationId);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

v1Router.get("/profile", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const profile = await getOrCreateProfile(requireUser(req));
    res.json({ profile });
  } catch (err) {
    next(err);
  }
});

v1Router.patch("/profile", requireAuth, writeLimiter, async (req: AuthedRequest, res, next) => {
  try {
    const body = profileUpdateSchema.parse(req.body);
    const profile = await updateProfile(requireUser(req), body);
    res.json({ profile });
  } catch (err) {
    next(err);
  }
});

v1Router.get("/jobs", requireAuth, async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit ?? 20), 50);
    const offset = Math.max(Number(req.query.offset ?? 0), 0);
    const result = await listJobs(limit, offset);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

v1Router.post("/jobs/search", requireAuth, async (req, res, next) => {
  try {
    const body = jobSearchSchema.parse(req.body);
    if (!body.query) {
      const result = await listJobs(body.limit, 0);
      return res.json(result);
    }
    const items = await searchJobsText(body.query, body.limit);
    res.json({ total: items.length, items });
  } catch (err) {
    next(err);
  }
});

v1Router.get("/jobs/:id", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const job = await getJobById(req.params.id, requireUser(req));
    if (!job) return res.status(404).json({ error: "Job not found" });
    res.json({ job });
  } catch (err) {
    next(err);
  }
});

v1Router.get("/recommendations", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const recommendations = await listRecommendations(requireUser(req));
    res.json({ recommendations });
  } catch (err) {
    next(err);
  }
});

v1Router.post(
  "/recommendations/generate",
  requireAuth,
  writeLimiter,
  async (req: AuthedRequest, res, next) => {
    try {
      const recommendations = await generateRecommendations(requireUser(req));
      res.json({ recommendations });
    } catch (err) {
      next(err);
    }
  },
);

v1Router.post("/feedback", requireAuth, writeLimiter, async (req: AuthedRequest, res, next) => {
  try {
    const body = feedbackSchema.parse(req.body);
    const result = await recordFeedback(
      requireUser(req),
      body.jobId,
      body.feedbackType,
      body.reason,
    );
    if (!result.ok) return res.status(404).json({ error: result.error });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

v1Router.post("/jobs/:id/save", requireAuth, writeLimiter, async (req: AuthedRequest, res, next) => {
  try {
    const result = await saveJob(requireUser(req), req.params.id);
    if (!result.ok) return res.status(404).json({ error: result.error });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

v1Router.delete(
  "/jobs/:id/save",
  requireAuth,
  writeLimiter,
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await unsaveJob(requireUser(req), req.params.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

v1Router.post("/internal/ingest", async (req, res, next) => {
  try {
    const secret = req.headers["x-cron-secret"];
    if (!env.CRON_SECRET || secret !== env.CRON_SECRET) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const ingest = await ingestJobs();
    let embed = { processed: 0, skipped: 0 };
    try {
      embed = await generateMissingEmbeddings();
    } catch (err) {
      return res.json({
        ok: true,
        ingest,
        embedError: err instanceof Error ? err.message : "embed failed",
      });
    }
    res.json({ ok: true, ingest, embed });
  } catch (err) {
    next(err);
  }
});
