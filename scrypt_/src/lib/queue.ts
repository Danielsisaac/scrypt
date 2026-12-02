import { Queue } from "bullmq";
import IORedis from "ioredis";

const globalQueue = globalThis as unknown as { connection?: IORedis; generationQueue?: Queue };
export const redisConnection = globalQueue.connection ?? new IORedis(process.env.REDIS_URL || "redis://localhost:6379", { maxRetriesPerRequest: null });
export const generationQueue = globalQueue.generationQueue ?? new Queue("scrypt-generation", { connection: redisConnection });
if (process.env.NODE_ENV !== "production") { globalQueue.connection = redisConnection; globalQueue.generationQueue = generationQueue; }
