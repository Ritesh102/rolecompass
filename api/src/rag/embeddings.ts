// @ts-nocheck
import { AI_VERSIONS } from "../ai/versions.js";
import { getOpenAI } from "../ai/openai.js";

export function buildJobEmbeddingText(job: {
  title: string;
  company: string;
  skills: string[];
  experience: string | null;
  description: string;
}): string {
  const responsibilities = extractResponsibilityLines(job.description);
  return [
    `Title: ${job.title}`,
    `Company: ${job.company}`,
    `Skills: ${job.skills.join(", ")}`,
    `Responsibilities: ${responsibilities.join("; ")}`,
    `Experience: ${job.experience ?? "Not specified"}`,
    `Description: ${job.description.slice(0, 6000)}`,
  ].join("\n");
}

export function buildProfileQueryText(profile: {
  currentRole?: string | null;
  preferredRoles: string[];
  preferredSkills: string[];
  preferredResponsibilities: string[];
  careerGoals: string[];
  location?: string | null;
  workMode?: string | null;
  experience?: string | null;
  excludedSkills?: string[];
}): string {
  return [
    `Current role: ${profile.currentRole ?? ""}`,
    `Preferred roles: ${profile.preferredRoles.join(", ")}`,
    `Preferred skills: ${profile.preferredSkills.join(", ")}`,
    `Preferred responsibilities: ${profile.preferredResponsibilities.join(", ")}`,
    `Career goals: ${profile.careerGoals.join(", ")}`,
    `Location: ${profile.location ?? ""}`,
    `Work mode: ${profile.workMode ?? ""}`,
    `Experience: ${profile.experience ?? ""}`,
    `Avoid: ${(profile.excludedSkills ?? []).join(", ")}`,
  ].join("\n");
}

export function extractResponsibilityLines(description: string): string[] {
  const lines = description
    .split(/[\n•·\-–]/)
    .map((l) => l.trim())
    .filter((l) => l.length > 20 && l.length < 200);
  return lines.slice(0, 12);
}

export async function embedText(text: string): Promise<number[]> {
  const openai = getOpenAI();
  const response = await openai.embeddings.create({
    model: AI_VERSIONS.embeddingModel,
    input: text.slice(0, 8000),
  });
  return response.data[0].embedding;
}

export function vectorLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}
