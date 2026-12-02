import { requireAdmin, jsonAuthError } from "@/lib/auth";
export async function adminGuard<T>(run: (admin: NonNullable<Awaited<ReturnType<typeof requireAdmin>>>) => Promise<T>) {
  try { const admin = await requireAdmin(); return await run(admin); }
  catch (error) { return jsonAuthError(error); }
}
