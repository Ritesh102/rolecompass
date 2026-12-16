// @ts-nocheck
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ error: "Not found" });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: "Validation error",
      details: err.flatten(),
    });
  }

  const openAi = err as { code?: string; status?: number; message?: string } | null;
  const openAiCode = openAi?.code;
  const openAiMessage = typeof openAi?.message === "string" ? openAi.message : "";
  const isOutOfCredits =
    openAiCode === "insufficient_quota" ||
    openAiCode === "credit_balance_exhausted" ||
    /insufficient.?quota|credit.?balance|no credits remaining|billing/i.test(openAiMessage);

  if (isOutOfCredits) {
    console.error(err);
    return res.status(503).json({
      error: "AI provider unavailable",
      message: "Not enough credits",
    });
  }

  const message = err instanceof Error ? err.message : "Internal server error";
  const isConfig =
    message.includes("OPENAI_API_KEY") ||
    message.includes("SUPABASE_JWT_SECRET") ||
    message.includes("DATABASE_URL");

  console.error(err);
  return res.status(isConfig ? 503 : 500).json({
    error: isConfig ? "Configuration error" : "Internal server error",
    message,
  });
}
