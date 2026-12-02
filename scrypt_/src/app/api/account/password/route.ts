import { compare, hash } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonAuthError, requireUser } from "@/lib/auth";
import { sendPasswordChangedEmail } from "@/lib/mail";

const schema = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(10).max(128) });

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "Enter your current password and a new password of at least 10 characters." }, { status: 400 });

    const record = await prisma.user.findUnique({ where: { id: user.id }, select: { id: true, name: true, email: true, passwordHash: true } });
    if (!record || !(await compare(parsed.data.currentPassword, record.passwordHash))) return Response.json({ error: "Your current password is incorrect." }, { status: 400 });
    if (await compare(parsed.data.newPassword, record.passwordHash)) return Response.json({ error: "Choose a password different from your current one." }, { status: 400 });

    const passwordHash = await hash(parsed.data.newPassword, 12);
    await prisma.$transaction([
      prisma.user.update({ where: { id: record.id }, data: { passwordHash } }),
      prisma.passwordResetToken.deleteMany({ where: { userId: record.id } }),
    ]);

    let notificationSent = true;
    try { await sendPasswordChangedEmail(record.email, record.name); }
    catch (error) { notificationSent = false; console.error("Password changed email could not be sent.", error); }

    return Response.json({ ok: true, notificationSent });
  } catch (error) {
    return jsonAuthError(error);
  }
}
