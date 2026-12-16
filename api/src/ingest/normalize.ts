// @ts-nocheck
import { contentHash } from "../utils/hash.js";
import { extractExperience, stripHtml } from "../utils/text.js";

export type NormalizedJob = {
  source: string;
  externalId: string;
  title: string;
  company: string;
  description: string;
  location: string | null;
  workMode: string | null;
  experience: string | null;
  skills: string[];
  applyUrl: string;
  postedAt: Date | null;
  contentHash: string;
};

function inferWorkMode(remote: boolean | undefined, location: string | null, text: string): string {
  if (remote === true) return "remote";
  const corpus = `${location ?? ""} ${text}`.toLowerCase();
  if (/\bhybrid\b/.test(corpus)) return "hybrid";
  if (/\bremote\b/.test(corpus)) return "remote";
  if (location) return "onsite";
  return "remote";
}

export function normalizeArbeitnowJob(raw: {
  slug: string;
  title: string;
  company_name: string;
  description: string;
  remote?: boolean;
  url: string;
  tags?: string[];
  location?: string;
  created_at?: number;
}): NormalizedJob {
  const description = stripHtml(raw.description ?? "");
  const location = raw.location?.trim() || null;
  const skills = (raw.tags ?? []).map((t) => t.trim()).filter(Boolean);
  const workMode = inferWorkMode(raw.remote, location, description);
  const experience = extractExperience(`${raw.title} ${description}`);
  const hash = contentHash([
    raw.title,
    raw.company_name,
    description,
    location ?? "",
    workMode,
    skills.join(","),
  ]);

  return {
    source: "arbeitnow",
    externalId: raw.slug,
    title: raw.title.trim(),
    company: raw.company_name.trim(),
    description,
    location,
    workMode,
    experience,
    skills,
    applyUrl: raw.url,
    postedAt: raw.created_at ? new Date(raw.created_at * 1000) : null,
    contentHash: hash,
  };
}

export function normalizeRemotiveJob(raw: {
  id: number | string;
  url: string;
  title: string;
  company_name: string;
  description: string;
  candidate_required_location?: string;
  job_type?: string;
  tags?: string[];
  category?: string;
  publication_date?: string;
}): NormalizedJob {
  const description = stripHtml(raw.description ?? "");
  const location = raw.candidate_required_location?.trim() || "Worldwide";
  const skills = [...(raw.tags ?? []), raw.category].filter(Boolean).map((t) => String(t).trim());
  const workMode = "remote";
  const experience = extractExperience(`${raw.title} ${description}`);
  const hash = contentHash([
    raw.title,
    raw.company_name,
    description,
    location,
    workMode,
    skills.join(","),
  ]);

  return {
    source: "remotive",
    externalId: String(raw.id),
    title: raw.title.trim(),
    company: raw.company_name.trim(),
    description,
    location,
    workMode,
    experience,
    skills,
    applyUrl: raw.url,
    postedAt: raw.publication_date ? new Date(raw.publication_date) : null,
    contentHash: hash,
  };
}
