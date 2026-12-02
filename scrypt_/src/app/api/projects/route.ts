import { z } from "zod";
import { requireUser, jsonAuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { defaultWordCaps } from "@/lib/packages";
const schema = z.object({ title: z.string().trim().min(2).max(180), topic: z.string().trim().min(5).max(2000), discipline: z.string().trim().min(2).max(120), folderId: z.string().uuid().optional(), packageId: z.string().uuid().optional(), scope: z.enum(["CHAPTERS_1_2", "FULL_DISSERTATION", "SELECTED_CHAPTERS"]).default("CHAPTERS_1_2"), selectedChapters: z.array(z.number().int().min(1).max(5)).optional(), degree: z.enum(["BACHELORS", "MASTERS", "PHD"]), citationStyle: z.string().default("apa"), minPublicationYear: z.number().int().min(1800).max(2100).optional(), maxPublicationYear: z.number().int().min(1800).max(2100).optional(), targetWords: z.number().int().min(100).max(200_000), currency: z.enum(["NGN", "USD"]).default("NGN") });

export async function GET() {
  try { const user = await requireUser(); const projects = await prisma.project.findMany({ where: { ownerId: user.id, deletedAt: null }, include: { package: true, folder: true }, orderBy: { updatedAt: "desc" } }); return Response.json({ projects }); }
  catch (e) { return jsonAuthError(e); }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(); const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "Check the project details and try again.", details: parsed.error.flatten() }, { status: 400 });
    const d = parsed.data;
    if (d.minPublicationYear && d.maxPublicationYear && d.minPublicationYear > d.maxPublicationYear) return Response.json({ error: "The start year must be before the end year." }, { status: 400 });
    if (d.folderId && !await prisma.folder.findFirst({ where: { id: d.folderId, userId: user.id, deletedAt: null } })) return Response.json({ error: "Folder not found." }, { status: 404 });
    let packageId = d.packageId;
    if (!packageId && d.scope === "CHAPTERS_1_2") {
      const found = await prisma.package.findUnique({ where: { scope_degree: { scope: d.scope, degree: d.degree } } });
      if (found?.enabled) packageId = found.id;
    }
    const selectedPackage = packageId ? await prisma.package.findFirst({ where: { id: packageId, enabled: true, scope: d.scope, degree: d.degree } }) : null;
    if (packageId && !selectedPackage) return Response.json({ error: "This package is unavailable." }, { status: 400 });
    const degreeCap = defaultWordCaps[d.degree];
    const packageCap = selectedPackage?.maxWords ?? degreeCap;
    const maxWords = d.scope === "CHAPTERS_1_2" ? Math.min(packageCap, degreeCap) : packageCap;
    if (d.targetWords && maxWords && d.targetWords > maxWords) return Response.json({ error: `This project package allows up to ${maxWords.toLocaleString()} words.` }, { status: 400 });
    if (d.scope === "SELECTED_CHAPTERS" && !d.selectedChapters?.length) return Response.json({ error: "Choose at least one chapter." }, { status: 400 });
    const project = await prisma.project.create({ data: { ownerId: user.id, folderId: d.folderId, packageId: selectedPackage?.id, title: d.title, topic: d.topic, discipline: d.discipline, scope: d.scope, selectedChapters: d.scope === "SELECTED_CHAPTERS" ? [...new Set(d.selectedChapters)] : [], degree: d.degree, citationStyle: d.citationStyle, minPublicationYear: d.minPublicationYear, maxPublicationYear: d.maxPublicationYear, targetWords: d.targetWords ?? maxWords, currency: d.currency, amountMinor: selectedPackage ? (d.currency === "USD" ? selectedPackage.priceUsdMinor : selectedPackage.priceNgnMinor) : null, status: "LOCKED" } });
    await audit("PROJECT_CREATED_LOCKED", { actorId: user.id, projectId: project.id, details: { scope: project.scope, degree: project.degree } });
    return Response.json({ project }, { status: 201 });
  } catch (e) { return jsonAuthError(e); }
}
