// @ts-nocheck
import { prisma } from "../db.js";
import type { ProfileUpdate } from "../schemas/profile.js";

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string");
}

export function serializeProfile(row: {
  id: string;
  userId: string;
  currentRole: string | null;
  preferredRoles: unknown;
  preferredSkills: unknown;
  excludedSkills: unknown;
  preferredResponsibilities: unknown;
  excludedResponsibilities: unknown;
  careerGoals: unknown;
  location: string | null;
  workMode: string | null;
  experience: string | null;
  inferredNotes: unknown;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: row.id,
    userId: row.userId,
    currentRole: row.currentRole,
    preferredRoles: asStringArray(row.preferredRoles),
    preferredSkills: asStringArray(row.preferredSkills),
    excludedSkills: asStringArray(row.excludedSkills),
    preferredResponsibilities: asStringArray(row.preferredResponsibilities),
    excludedResponsibilities: asStringArray(row.excludedResponsibilities),
    careerGoals: asStringArray(row.careerGoals),
    location: row.location,
    workMode: row.workMode,
    experience: row.experience,
    inferredNotes: asStringArray(row.inferredNotes),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function getOrCreateProfile(userId: string) {
  const existing = await prisma.userProfile.findUnique({ where: { userId } });
  if (existing) return serializeProfile(existing);
  const created = await prisma.userProfile.create({
    data: { userId },
  });
  return serializeProfile(created);
}

export async function updateProfile(userId: string, update: ProfileUpdate) {
  await getOrCreateProfile(userId);
  const data: Record<string, unknown> = {};
  if (update.currentRole !== undefined) data.currentRole = update.currentRole;
  if (update.preferredRoles !== undefined) data.preferredRoles = update.preferredRoles;
  if (update.preferredSkills !== undefined) data.preferredSkills = update.preferredSkills;
  if (update.excludedSkills !== undefined) data.excludedSkills = update.excludedSkills;
  if (update.preferredResponsibilities !== undefined) {
    data.preferredResponsibilities = update.preferredResponsibilities;
  }
  if (update.excludedResponsibilities !== undefined) {
    data.excludedResponsibilities = update.excludedResponsibilities;
  }
  if (update.careerGoals !== undefined) data.careerGoals = update.careerGoals;
  if (update.location !== undefined) data.location = update.location;
  if (update.workMode !== undefined) data.workMode = update.workMode;
  if (update.experience !== undefined) data.experience = update.experience;
  if (update.inferredNotes !== undefined) data.inferredNotes = update.inferredNotes;

  const updated = await prisma.userProfile.update({
    where: { userId },
    data,
  });
  return serializeProfile(updated);
}

/** Merge tool updates: explicit fields overwrite; inferred notes append only. */
export async function mergePreferences(
  userId: string,
  update: ProfileUpdate & { mode?: "explicit" | "inferred" },
) {
  const current = await getOrCreateProfile(userId);
  if (update.mode === "inferred") {
    const notes = [...current.inferredNotes];
    if (update.currentRole && !current.currentRole) {
      // soft fill only empty fields
    }
    const soft: ProfileUpdate = {};
    if (!current.currentRole && update.currentRole) soft.currentRole = update.currentRole;
    if (current.preferredRoles.length === 0 && update.preferredRoles) {
      soft.preferredRoles = update.preferredRoles;
    }
    if (current.preferredSkills.length === 0 && update.preferredSkills) {
      soft.preferredSkills = update.preferredSkills;
    }
    if (
      current.preferredResponsibilities.length === 0 &&
      update.preferredResponsibilities
    ) {
      soft.preferredResponsibilities = update.preferredResponsibilities;
    }
    if (current.careerGoals.length === 0 && update.careerGoals) {
      soft.careerGoals = update.careerGoals;
    }
    if (!current.location && update.location) soft.location = update.location;
    if (!current.workMode && update.workMode) soft.workMode = update.workMode;
    if (!current.experience && update.experience) soft.experience = update.experience;
    if (update.inferredNotes) soft.inferredNotes = [...notes, ...update.inferredNotes];
    return updateProfile(userId, soft);
  }

  return updateProfile(userId, update);
}
