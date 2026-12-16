import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/db.js";

const testUserId = "11111111-1111-1111-1111-111111111111";

async function canConnect(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

describe("API integration", async () => {
  const ready = await canConnect();
  const app = createApp();

  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    if (!ready) return;
    await prisma.userProfile.deleteMany({ where: { userId: testUserId } });
  });

  afterAll(async () => {
    if (ready) {
      await prisma.feedback.deleteMany({ where: { userId: testUserId } });
      await prisma.recommendation.deleteMany({ where: { userId: testUserId } });
      await prisma.message.deleteMany({
        where: { conversation: { userId: testUserId } },
      });
      await prisma.conversation.deleteMany({ where: { userId: testUserId } });
      await prisma.userProfile.deleteMany({ where: { userId: testUserId } });
    }
    await prisma.$disconnect();
  });

  it.skipIf(!ready)("health responds", async () => {
    const res = await request(app).get("/health");
    expect([200, 503]).toContain(res.status);
  });

  it("rejects unauthenticated profile", async () => {
    const res = await request(app).get("/api/v1/profile");
    expect(res.status).toBe(401);
  });

  it.skipIf(!ready)("creates and updates profile with test auth", async () => {
    const getRes = await request(app)
      .get("/api/v1/profile")
      .set("Authorization", `Bearer test-user-${testUserId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.profile.userId).toBe(testUserId);

    const patchRes = await request(app)
      .patch("/api/v1/profile")
      .set("Authorization", `Bearer test-user-${testUserId}`)
      .send({
        preferredSkills: ["TypeScript", "PostgreSQL"],
        excludedSkills: ["PHP"],
        workMode: "remote",
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.profile.preferredSkills).toContain("TypeScript");
  });
});
