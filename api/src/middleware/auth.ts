// @ts-nocheck
import type { NextFunction, Request, Response } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { env, requireJwtSecret } from "../config.js";

export type AuthedRequest = Request & { userId?: string };

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks() {
  if (!env.SUPABASE_URL) return null;
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`));
  }
  return jwks;
}

async function verifyToken(token: string): Promise<string> {
  // Prefer HS256 with JWT secret (default Supabase legacy tokens)
  try {
    const secret = new TextEncoder().encode(requireJwtSecret());
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
    });
    if (!payload.sub) throw new Error("Missing sub");
    return payload.sub;
  } catch (hsError) {
    const remote = getJwks();
    if (!remote) throw hsError;
    const { payload } = await jwtVerify(token, remote);
    if (!payload.sub) throw new Error("Missing sub");
    return payload.sub;
  }
}

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Unauthorized",
        message: "Missing Bearer token. Sign in first — see SETUP.md if auth is not configured.",
      });
    }
    const token = header.slice("Bearer ".length).trim();

    if (
      (process.env.NODE_ENV === "test" || env.NODE_ENV === "test") &&
      token.startsWith("test-user-")
    ) {
      req.userId = token.replace("test-user-", "");
      return next();
    }

    if (!env.SUPABASE_JWT_SECRET && !env.SUPABASE_URL) {
      return res.status(503).json({
        error: "Auth not configured",
        message:
          "SUPABASE_JWT_SECRET is missing. Add Supabase credentials to api/.env — see SETUP.md.",
      });
    }

    req.userId = await verifyToken(token);
    return next();
  } catch {
    return res.status(401).json({ error: "Unauthorized", message: "Invalid or expired token" });
  }
}

export function requireUser(req: AuthedRequest): string {
  if (!req.userId) throw new Error("Missing authenticated user");
  return req.userId;
}
