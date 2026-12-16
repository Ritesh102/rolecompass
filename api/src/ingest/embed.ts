// @ts-nocheck
import { AI_VERSIONS } from "../ai/versions.js";
import { prisma } from "../db.js";
import { buildJobEmbeddingText, embedText, vectorLiteral } from "../rag/embeddings.js";

export async function generateMissingEmbeddings(batchSize = 32): Promise<{
  processed: number;
  skipped: number;
}> {
  const jobs = await prisma.job.findMany({
    where: { isActive: true },
    include: { embedding: true },
    orderBy: { updatedAt: "desc" },
  });

  let processed = 0;
  let skipped = 0;

  const needsUpdate = jobs.filter(
    (job) => !job.embedding || job.embedding.contentHash !== job.contentHash,
  );

  for (let i = 0; i < needsUpdate.length; i += batchSize) {
    const batch = needsUpdate.slice(i, i + batchSize);
    for (const job of batch) {
      const skills = Array.isArray(job.skills) ? (job.skills as string[]) : [];
      const text = buildJobEmbeddingText({
        title: job.title,
        company: job.company,
        skills,
        experience: job.experience,
        description: job.description,
      });
      const embedding = await embedText(text);
      const literal = vectorLiteral(embedding);
      // literal is only numeric vector text from OpenAI embeddings
      await prisma.$executeRawUnsafe(
        `INSERT INTO job_embeddings (id, job_id, embedding, model_name, content_hash, created_at, updated_at)
         VALUES (gen_random_uuid(), $1::uuid, $2::vector, $3, $4, NOW(), NOW())
         ON CONFLICT (job_id) DO UPDATE SET
           embedding = EXCLUDED.embedding,
           model_name = EXCLUDED.model_name,
           content_hash = EXCLUDED.content_hash,
           updated_at = NOW()`,
        job.id,
        literal,
        AI_VERSIONS.embeddingModel,
        job.contentHash,
      );
      processed += 1;
    }
  }

  skipped = jobs.length - needsUpdate.length;
  return { processed, skipped };
}

async function main() {
  const result = await generateMissingEmbeddings();
  console.log(JSON.stringify({ ok: true, ...result }, null, 2));
  await prisma.$disconnect();
}

const isDirectRun =
  process.argv[1]?.includes("ingest/embed") || process.argv[1]?.includes("ingest\\embed");

if (isDirectRun) {
  main().catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
}
