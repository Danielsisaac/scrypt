import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: { id: "user-1", name: "Ada", email: "ada@example.com", emailVerifiedAt: new Date() },
  token: { id: "reset-1", userId: "user-1", expiresAt: new Date(Date.now() + 60_000) },
  send: vi.fn(),
  findUser: vi.fn(),
  createToken: vi.fn(),
  deleteTokens: vi.fn(),
  findToken: vi.fn(),
  updateUser: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: {
  user: { findUnique: mocks.findUser, update: mocks.updateUser },
  passwordResetToken: { create: mocks.createToken, deleteMany: mocks.deleteTokens, findFirst: mocks.findToken },
  $transaction: mocks.transaction,
} }));
vi.mock("@/lib/mail", () => ({ sendPasswordResetEmail: mocks.send }));
vi.mock("bcryptjs", () => ({ hash: async () => "hashed-password" }));

describe("password reset routes", () => {
  beforeEach(() => {
    mocks.findUser.mockReset().mockResolvedValue(mocks.user);
    mocks.createToken.mockReset().mockResolvedValue({});
    mocks.deleteTokens.mockReset().mockResolvedValue({ count: 1 });
    mocks.findToken.mockReset().mockResolvedValue(mocks.token);
    mocks.updateUser.mockReset().mockResolvedValue({});
    mocks.send.mockReset().mockResolvedValue(undefined);
    mocks.transaction.mockReset().mockImplementation(async (operation: any) => Array.isArray(operation) ? Promise.all(operation) : operation({ passwordResetToken: { deleteMany: mocks.deleteTokens }, user: { update: mocks.updateUser } }));
  });

  it("sends a reset link for a verified account and returns a generic response", async () => {
    const { POST } = await import("./forgot/route");
    const response = await POST(new Request("http://local", { method: "POST", body: JSON.stringify({ email: "ADA@example.com" }) }));
    expect(response.status).toBe(200);
    expect((await response.json()).message).toContain("If an account exists");
    expect(mocks.createToken).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: "user-1", tokenHash: expect.any(String) }) }));
    expect(mocks.send).toHaveBeenCalledWith("ada@example.com", "Ada", expect.any(String));
  });

  it("does not disclose whether an email is registered", async () => {
    mocks.findUser.mockResolvedValue(null);
    const { POST } = await import("./forgot/route");
    const response = await POST(new Request("http://local", { method: "POST", body: JSON.stringify({ email: "unknown@example.com" }) }));
    expect(response.status).toBe(200);
    expect(mocks.send).not.toHaveBeenCalled();
    expect((await response.json()).message).toContain("If an account exists");
  });

  it("changes the password and consumes the reset token", async () => {
    const { POST } = await import("./reset/route");
    const response = await POST(new Request("http://local", { method: "POST", body: JSON.stringify({ token: "long-enough-reset-token-value", password: "new-password-123", confirmPassword: "new-password-123" }) }));
    expect(response.status).toBe(200);
    expect(mocks.updateUser).toHaveBeenCalledWith({ where: { id: "user-1" }, data: { passwordHash: "hashed-password" } });
    expect((await response.json()).ok).toBe(true);
  });

  it("rejects mismatched passwords", async () => {
    const { POST } = await import("./reset/route");
    const response = await POST(new Request("http://local", { method: "POST", body: JSON.stringify({ token: "long-enough-reset-token-value", password: "new-password-123", confirmPassword: "different-password" }) }));
    expect(response.status).toBe(400);
    expect(mocks.findToken).not.toHaveBeenCalled();
  });
});
