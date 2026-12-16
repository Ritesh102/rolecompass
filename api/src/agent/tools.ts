// @ts-nocheck
import { z } from "zod";
import { compareJobs, getJobById } from "../services/jobs.js";
import { recordFeedback } from "../services/feedback.js";
import { getOrCreateProfile, mergePreferences } from "../services/profile.js";
import { generateRecommendations, listRecommendations } from "../services/recommendations.js";
import { profileUpdateSchema } from "../schemas/profile.js";

// Loosely typed so Vercel's NodeNext build doesn't choke on OpenAI namespace types.
export const toolDefinitions: unknown[] = [
  {
    type: "function",
    function: {
      name: "search_jobs",
      description:
        "Search and rank jobs for the authenticated user using their saved preferences. Persists recommendations.",
      parameters: {
        type: "object",
        properties: {
          reason: { type: "string", description: "Why you are searching now" },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_user_preferences",
      description:
        "Update the user's structured career preferences. Use mode=explicit for corrections the user stated clearly.",
      parameters: {
        type: "object",
        properties: {
          mode: { type: "string", enum: ["explicit", "inferred"] },
          currentRole: { type: "string" },
          preferredRoles: { type: "array", items: { type: "string" } },
          preferredSkills: { type: "array", items: { type: "string" } },
          excludedSkills: { type: "array", items: { type: "string" } },
          preferredResponsibilities: { type: "array", items: { type: "string" } },
          excludedResponsibilities: { type: "array", items: { type: "string" } },
          careerGoals: { type: "array", items: { type: "string" } },
          location: { type: "string" },
          workMode: { type: "string", enum: ["remote", "onsite", "hybrid", "any"] },
          experience: { type: "string" },
          inferredNotes: { type: "array", items: { type: "string" } },
        },
        required: ["mode"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_user_preferences",
      description: "Load the user's saved career preferences.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "get_job_details",
      description: "Get details for a specific job by id from the database.",
      parameters: {
        type: "object",
        properties: { jobId: { type: "string" } },
        required: ["jobId"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "compare_jobs",
      description: "Compare 2-3 jobs from the database by id.",
      parameters: {
        type: "object",
        properties: {
          jobIds: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 3 },
        },
        required: ["jobIds"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "record_feedback",
      description: "Record like, not_interested, or save feedback for a job.",
      parameters: {
        type: "object",
        properties: {
          jobId: { type: "string" },
          feedbackType: { type: "string", enum: ["like", "not_interested", "save"] },
          reason: { type: "string" },
        },
        required: ["jobId", "feedbackType"],
        additionalProperties: false,
      },
    },
  },
];

const searchArgs = z.object({ reason: z.string().optional() });
const updateArgs = profileUpdateSchema.extend({
  mode: z.enum(["explicit", "inferred"]),
});
const jobIdArgs = z.object({ jobId: z.string().uuid() });
const compareArgs = z.object({
  jobIds: z.array(z.string().uuid()).min(2).max(3),
});
const feedbackArgs = z.object({
  jobId: z.string().uuid(),
  feedbackType: z.enum(["like", "not_interested", "save"]),
  reason: z.string().optional(),
});

export async function executeTool(
  userId: string,
  name: string,
  rawArgs: string,
): Promise<{ ok: boolean; result?: unknown; error?: string }> {
  try {
    const args = rawArgs ? JSON.parse(rawArgs) : {};

    switch (name) {
      case "search_jobs": {
        searchArgs.parse(args);
        const recommendations = await generateRecommendations(userId);
        return {
          ok: true,
          result: {
            count: recommendations.length,
            recommendations: recommendations.map((r) => ({
              jobId: r.jobId,
              title: r.job.title,
              company: r.job.company,
              matchScore: r.matchScore,
              applyUrl: r.job.applyUrl,
              source: r.job.source,
              summary:
                typeof r.explanation === "object" &&
                r.explanation &&
                "summary" in (r.explanation as object)
                  ? (r.explanation as { summary: string }).summary
                  : "",
            })),
          },
        };
      }
      case "update_user_preferences": {
        const parsed = updateArgs.parse(args);
        const profile = await mergePreferences(userId, parsed);
        return { ok: true, result: { profile } };
      }
      case "get_user_preferences": {
        const profile = await getOrCreateProfile(userId);
        return { ok: true, result: { profile } };
      }
      case "get_job_details": {
        const { jobId } = jobIdArgs.parse(args);
        const job = await getJobById(jobId, userId);
        if (!job) return { ok: false, error: "Job not found" };
        return { ok: true, result: { job } };
      }
      case "compare_jobs": {
        const { jobIds } = compareArgs.parse(args);
        const jobs = await compareJobs(jobIds);
        return { ok: true, result: { jobs } };
      }
      case "record_feedback": {
        const parsed = feedbackArgs.parse(args);
        const result = await recordFeedback(
          userId,
          parsed.jobId,
          parsed.feedbackType,
          parsed.reason,
        );
        if (!result.ok) return { ok: false, error: result.error };
        return { ok: true, result };
      }
      case "list_recommendations": {
        const recommendations = await listRecommendations(userId);
        return { ok: true, result: { recommendations } };
      }
      default:
        return { ok: false, error: `Unknown tool: ${name}` };
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Tool execution failed",
    };
  }
}
