import mammoth from "mammoth";
import pdfParse from "pdf-parse";
import { requireUser, jsonAuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { putObject } from "@/lib/storage";
import { createClientPassages } from "@/lib/evidence";
import { audit } from "@/lib/audit";
import { generationQueue } from "@/lib/queue";
import { prisma as db } from "@/lib/prisma";

const accepted = new Set(["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain"]);
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(); const { id } = await params; const project = await prisma.project.findFirst({ where: { id, ownerId: user.id, deletedAt: null } });
    if (!project) return Response.json({ error: "Project not found." }, { status: 404 });
    const data = await request.formData(); const file = data.get("file");
    if (!(file instanceof File)) return Response.json({ error: "Choose a document to upload." }, { status: 400 });
    const maxBytes = Number(process.env.MAX_UPLOAD_MB || 40) * 1024 * 1024;
    if (!accepted.has(file.type) || file.size > maxBytes) return Response.json({ error: `Upload DOCX, PDF, or TXT up to ${Math.round(maxBytes / 1024 / 1024)} MB.` }, { status: 400 });
    const bytes = Buffer.from(await file.arrayBuffer()); let extracted = "";
    if (file.type === "text/plain") extracted = bytes.toString("utf8");
    else if (file.type === "application/pdf") extracted = (await pdfParse(bytes)).text;
    else extracted = (await mammoth.extractRawText({ buffer: bytes })).value;
    if (extracted.trim().length < 30) return Response.json({ error: "No usable text was found in this document." }, { status: 422 });
    const storageKey = `clients/${user.id}/projects/${project.id}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, "_")}`;
    await putObject(storageKey, bytes, file.type);
    const record = await prisma.projectFile.create({ data: { projectId: project.id, fileName: file.name, mimeType: file.type, storageKey, sizeBytes: file.size, extractedText: extracted, indexedAt: new Date() } });
    const passageCount = await createClientPassages(project.id, record.id, extracted);
    await audit("PROJECT_FILE_UPLOADED", { actorId: user.id, projectId: project.id, details: { fileId: record.id, passageCount } });
    if (project.scope !== "CHAPTERS_1_2") {
      await db.generationJob.upsert({ where: { idempotencyKey: `intake:${project.id}:${record.id}` }, create: { projectId: project.id, idempotencyKey: `intake:${project.id}:${record.id}`, kind: "INTAKE", stage: "DOCUMENT_REVIEW", status: "QUEUED" }, update: { status: "QUEUED" } });
      await generationQueue.add("intake", { projectId: project.id, fileId: record.id }, { jobId: `intake-${project.id}-${record.id}`, attempts: 4, backoff: { type: "exponential", delay: 5000 } });
    }
    return Response.json({ file: { id: record.id, fileName: record.fileName, sizeBytes: record.sizeBytes }, passageCount }, { status: 201 });
  } catch (e) { return jsonAuthError(e); }
}
