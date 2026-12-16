// @ts-nocheck
import { z } from "zod";
import { getOpenAI } from "../ai/openai.js";
import { AI_VERSIONS } from "../ai/versions.js";
import { explanationSchema, type Explanation } from "../schemas/profile.js";
import type { RankProfile, RankResult } from "../ranking/rank.js";
import type { RetrievedJob } from "./retrieve.js";

const batchSchema = z.object({
  explanations: z.array(
    z.object({
      jobId: z.string(),
      explanation: explanationSchema,
    }),
  ),
});

function evidenceIsGrounded(evidence: string[], description: string): string[] {
  const lower = description.toLowerCase();
  return evidence.filter((e) => {
    const snippet = e.toLowerCase().slice(0, 40);
    return lower.includes(snippet) || description.includes(e.slice(0, 40));
  });
}

function fallbackExplanation(
  rank: RankResult,
  job: RetrievedJob,
): Explanation {
  return {
    summary: `${job.title} at ${job.company} aligns with your stated preferences based on retrieved posting text.`,
    matched_skills: rank.matchedSkills,
    matched_responsibilities: rank.matchedResponsibilities,
    potential_mismatches: rank.potentialMismatches,
    evidence: rank.matchedSkills.slice(0, 3).map((s) => `Mention of ${s} in the posting`),
  };
}

export async function generateGroundedExplanations(
  profile: RankProfile,
  items: Array<{ rank: RankResult; job: RetrievedJob }>,
): Promise<Map<string, Explanation>> {
  const result = new Map<string, Explanation>();
  if (items.length === 0) return result;

  try {
    const openai = getOpenAI();
    const payload = items.map(({ job, rank }) => ({
      jobId: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      workMode: job.workMode,
      experience: job.experience,
      skills: job.skills,
      descriptionExcerpt: job.description.slice(0, 2500),
      deterministic: {
        matchScore: rank.totalScore,
        matchedSkills: rank.matchedSkills,
        matchedResponsibilities: rank.matchedResponsibilities,
        potentialMismatches: rank.potentialMismatches,
      },
    }));

    const completion = await openai.chat.completions.create({
      model: AI_VERSIONS.model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You explain job recommendations. Use ONLY the provided job description excerpts and user profile.
Do not invent salary, benefits, requirements, or company facts.
Return JSON: {"explanations":[{"jobId":"...","explanation":{"summary":"...","matched_skills":[],"matched_responsibilities":[],"potential_mismatches":[],"evidence":[]}}]}
Evidence strings must be short phrases copied or closely paraphrased from the description excerpt.
Prompt version: ${AI_VERSIONS.explanationPromptVersion}`,
        },
        {
          role: "user",
          content: JSON.stringify({
            profile,
            jobs: payload,
          }),
        },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = batchSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      for (const item of items) {
        result.set(item.job.id, fallbackExplanation(item.rank, item.job));
      }
      return result;
    }

    for (const item of items) {
      const found = parsed.data.explanations.find((e) => e.jobId === item.job.id);
      if (!found) {
        result.set(item.job.id, fallbackExplanation(item.rank, item.job));
        continue;
      }
      const explanation = {
        ...found.explanation,
        evidence: evidenceIsGrounded(found.explanation.evidence, item.job.description),
      };
      const validated = explanationSchema.safeParse(explanation);
      result.set(
        item.job.id,
        validated.success ? validated.data : fallbackExplanation(item.rank, item.job),
      );
    }
  } catch {
    for (const item of items) {
      result.set(item.job.id, fallbackExplanation(item.rank, item.job));
    }
  }

  return result;
}
