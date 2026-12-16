// @ts-nocheck
import { z } from "zod";

export const stringArraySchema = z.array(z.string().min(1)).default([]);

export const profileUpdateSchema = z.object({
  currentRole: z.string().nullable().optional(),
  preferredRoles: stringArraySchema.optional(),
  preferredSkills: stringArraySchema.optional(),
  excludedSkills: stringArraySchema.optional(),
  preferredResponsibilities: stringArraySchema.optional(),
  excludedResponsibilities: stringArraySchema.optional(),
  careerGoals: stringArraySchema.optional(),
  location: z.string().nullable().optional(),
  workMode: z.enum(["remote", "onsite", "hybrid", "any"]).nullable().optional(),
  experience: z.string().nullable().optional(),
  inferredNotes: stringArraySchema.optional(),
});

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

export const chatRequestSchema = z.object({
  message: z.string().min(1).max(4000),
  conversationId: z.string().uuid().optional(),
});

export const feedbackSchema = z.object({
  jobId: z.string().uuid(),
  feedbackType: z.enum(["like", "not_interested", "save"]),
  reason: z.string().max(1000).optional(),
});

export const jobSearchSchema = z.object({
  query: z.string().min(1).max(500).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const explanationSchema = z.object({
  summary: z.string(),
  matched_skills: z.array(z.string()),
  matched_responsibilities: z.array(z.string()),
  potential_mismatches: z.array(z.string()),
  evidence: z.array(z.string()),
});

export type Explanation = z.infer<typeof explanationSchema>;
