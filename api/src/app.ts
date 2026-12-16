// @ts-nocheck
import corsImport from "cors";
import express from "express";
import helmetImport from "helmet";
import { env } from "./config.js";
import { errorHandler, notFound } from "./middleware/error.js";
import { v1Router } from "./routes/v1.js";
import { prisma } from "./db.js";

// Some CJS packages expose either a default export or the function itself depending on bundler.
const helmet = (helmetImport as unknown as { default?: typeof helmetImport }).default ?? helmetImport;
const cors = (corsImport as unknown as { default?: typeof corsImport }).default ?? corsImport;

export function createApp() {
  const app = express();

  app.use((helmet as unknown as () => express.RequestHandler)());
  app.use(
    (cors as unknown as typeof corsImport)({
      origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      const jobs = await prisma.job.count({ where: { isActive: true } });
      res.json({
        ok: true,
        service: "rolecompass-api",
        activeJobs: jobs,
        openaiConfigured: Boolean(env.OPENAI_API_KEY),
        authConfigured: Boolean(env.SUPABASE_JWT_SECRET || env.SUPABASE_URL),
      });
    } catch (err) {
      res.status(503).json({
        ok: false,
        error: err instanceof Error ? err.message : "health check failed",
      });
    }
  });

  app.use("/api/v1", v1Router);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
