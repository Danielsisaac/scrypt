import { adminGuard } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export async function GET() {
  return adminGuard(async admin => {
    const users = await prisma.user.findMany({ where: { role: "CLIENT" }, select: { name: true, email: true, createdAt: true, emailVerifiedAt: true }, orderBy: { createdAt: "desc" } });
    const csvCell = (s: string) => `"${s.replaceAll('"', '""')}"`;
    const csv = ["name,email,created_at,email_verified", ...users.map(u => [u.name, u.email, u.createdAt.toISOString(), u.emailVerifiedAt ? "yes" : "no"].map(csvCell).join(","))].join("\r\n");
    await prisma.auditEvent.create({ data: { actorId: admin.id, event: "CLIENTS_CSV_EXPORTED", details: { count: users.length } } });
    return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": "attachment; filename=scrypt-clients.csv", "cache-control": "no-store" } });
  });
}
