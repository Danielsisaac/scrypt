import { Worker } from "bullmq";
import IORedis from "ioredis";
import { prisma } from "@/lib/prisma";
import { processOutline, processWriting, processExport, processStyleFeedback, processIntake } from "./pipeline";

const connection = new IORedis(process.env.REDIS_URL || "redis://localhost:6379", { maxRetriesPerRequest: null });
const worker = new Worker("scrypt-generation", async job => {
  const { projectId } = job.data as { projectId: string };
  try {
    if (job.name === "outline") await processOutline(projectId);
    else if (job.name === "write") await processWriting(projectId);
    else if (job.name === "export") await processExport(projectId);
    else if (job.name === "style-learn") await processStyleFeedback((job.data as { feedbackId: string }).feedbackId);
    else if (job.name === "intake") await processIntake(projectId, (job.data as { fileId: string }).fileId);
    else throw new Error(`Unknown job kind ${job.name}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Generation failed.";
    const retrying = job.attemptsMade + 1 < (job.opts.attempts ?? 1);
    if (job.name === "outline" || job.name === "write") {
      const key = job.name === "outline" ? `outline:${projectId}` : `write:${projectId}`;
      await prisma.generationJob.updateMany({ where: { idempotencyKey: key }, data: { status: retrying ? "RETRYING" : "FAILED", error: message, attempts: job.attemptsMade + 1 } });
      await prisma.project.update({ where: { id: projectId }, data: { status: retrying ? "GENERATING" : "FAILED" } });
    } else if (job.name === "intake") {
      const fileId = (job.data as { fileId: string }).fileId;
      await prisma.generationJob.updateMany({ where: { idempotencyKey: `intake:${projectId}:${fileId}` }, data: { status: retrying ? "RETRYING" : "FAILED", error: message, attempts: job.attemptsMade + 1 } });
    }
    throw error;
  }
}, { connection, concurrency: Number(process.env.WORKER_CONCURRENCY || 1), lockDuration: Number(process.env.WORKER_LOCK_DURATION_MS) || 1800000, lockRenewTime: 60000, limiter: { max: 5, duration: 1000 } });

worker.on("active", job => console.log(`Scrypt job ${job.id} started (${job.name}; project ${job.data?.projectId ?? "unknown"}).`));
worker.on("completed", job => console.log(`Scrypt job ${job.id} complete`));
worker.on("failed", (job, error) => console.error(`Scrypt job ${job?.id} failed`, error));
worker.on("error", error => console.error("Scrypt worker error", error));
console.log("Scrypt generation worker is listening.");

async function shutdown() { await worker.close(); await connection.quit(); await prisma.$disconnect(); process.exit(0); }
process.on("SIGINT", shutdown); process.on("SIGTERM", shutdown);
