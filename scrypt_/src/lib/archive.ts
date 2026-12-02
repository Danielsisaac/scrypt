import { gzip } from "node:zlib";
import { promisify } from "node:util";
import { putObject } from "@/lib/storage";
const gzipAsync = promisify(gzip);

export async function archiveProject(project: unknown) {
  const bytes = await gzipAsync(Buffer.from(JSON.stringify({ archivedAt: new Date().toISOString(), policy: "admin-only-indefinite", project }, null, 2)));
  const projectId = (project as { id: string }).id;
  const storageKey = `archives/${projectId}/${Date.now()}.json.gz`;
  await putObject(storageKey, bytes, "application/gzip");
  const { prisma } = await import("@/lib/prisma");
  await prisma.archivedProject.create({ data: { projectId, ownerId: (project as { ownerId: string }).ownerId, storageKey, sizeBytes: bytes.byteLength } });
  return storageKey;
}
