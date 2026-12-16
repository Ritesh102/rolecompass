// @ts-nocheck
import { config as loadEnv } from "dotenv";
import { z } from "zod";

loadEnv();

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  CRON_SECRET: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  DATABASE_URL: z
    .string()
    .default("postgresql://rolecompass:rolecompass@localhost:5433/rolecompass"),
  DIRECT_URL: z
    .string()
    .default("postgresql://rolecompass:rolecompass@localhost:5433/rolecompass"),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_JWT_SECRET: z.string().optional(),
  SKIP_OPENAI: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
  throw new Error(`Invalid environment: ${issues}`);
}

export const env = parsed.data;

export function requireOpenAIKey(): string {
  if (!env.OPENAI_API_KEY || env.OPENAI_API_KEY.trim() === "") {
    throw new Error(
      "OPENAI_API_KEY is missing. Add it to api/.env — see SETUP.md (OpenAI section).",
    );
  }
  return env.OPENAI_API_KEY;
}

export function requireJwtSecret(): string {
  if (!env.SUPABASE_JWT_SECRET || env.SUPABASE_JWT_SECRET.trim() === "") {
    throw new Error(
      "SUPABASE_JWT_SECRET is missing. Add it to api/.env — see SETUP.md (Supabase section).",
    );
  }
  return env.SUPABASE_JWT_SECRET;
}
