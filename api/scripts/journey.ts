/**
 * End-to-end API journey (requires running API + DB + auth test token mode).
 * Usage: npx tsx scripts/journey.ts
 */
import { createApp } from "../src/app.js";
import request from "supertest";
import { prisma } from "../src/db.js";

const userId = "22222222-2222-2222-2222-222222222222";

async function main() {
  process.env.NODE_ENV = "test";
  const app = createApp();
  const auth = `Bearer test-user-${userId}`;

  const health = await request(app).get("/health");
  console.log("health", health.status, health.body);

  const profile = await request(app)
    .patch("/api/v1/profile")
    .set("Authorization", auth)
    .send({
      currentRole: "Full-stack developer",
      preferredRoles: ["Backend engineer"],
      preferredSkills: ["Node.js", "PostgreSQL", "TypeScript"],
      excludedSkills: ["PHP"],
      preferredResponsibilities: ["API development"],
      excludedResponsibilities: ["manual QA"],
      careerGoals: ["AI products"],
      location: "Remote",
      workMode: "remote",
      experience: "3 years",
    });
  console.log("profile", profile.status);

  const jobs = await request(app).get("/api/v1/jobs?limit=5").set("Authorization", auth);
  console.log("jobs", jobs.status, jobs.body.total);

  if ((jobs.body.total ?? 0) > 0 && process.env.OPENAI_API_KEY) {
    const recs = await request(app)
      .post("/api/v1/recommendations/generate")
      .set("Authorization", auth);
    console.log("recommendations", recs.status, recs.body.recommendations?.length);
  } else {
    console.log("skip recommendations generate (need jobs + OPENAI_API_KEY)");
  }

  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
