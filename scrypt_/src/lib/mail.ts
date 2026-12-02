import nodemailer from "nodemailer";

const brand = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1d2925"><div style="text-align:center;padding:24px"><span style="font-weight:800;font-size:28px;color:#1e6958">Scrypt</span></div>`;

export async function sendVerificationEmail(to: string, name: string, token: string) {
  const url = `${process.env.APP_URL || "http://localhost:3000"}/verify?token=${encodeURIComponent(token)}`;
  const transport = nodemailer.createTransport({ host: process.env.MAIL_HOST || "localhost", port: Number(process.env.MAIL_PORT || 1025), secure: false, auth: process.env.MAIL_USER ? { user: process.env.MAIL_USER, pass: process.env.MAIL_PASSWORD } : undefined });
  await transport.sendMail({
    from: process.env.MAIL_FROM || "Scrypt <hello@scrypt.local>", to, subject: "Welcome to Scrypt — verify your email",
    text: `Welcome to Scrypt, ${name}. Your stop for scholar consultations. Verify your email: ${url}`,
    html: `${brand}<h1 style="font-size:24px">Welcome to Scrypt, ${escapeHtml(name)}.</h1><p>Your stop for scholar consultations.</p><p>Confirm your email address to get started. You’ll then return to Scrypt and log in.</p><p style="text-align:center;margin:32px"><a href="${url}" style="background:#246b5a;color:white;text-decoration:none;padding:14px 26px;border-radius:8px;font-weight:bold">Verify email</a></p><p>If you did not create an account, you can ignore this message.</p></div>`
  });
}

export async function sendPasswordResetEmail(to: string, name: string, token: string) {
  const url = `${process.env.APP_URL || "http://localhost:3000"}/reset-password?token=${encodeURIComponent(token)}`;
  const transport = nodemailer.createTransport({ host: process.env.MAIL_HOST || "localhost", port: Number(process.env.MAIL_PORT || 1025), secure: false, auth: process.env.MAIL_USER ? { user: process.env.MAIL_USER, pass: process.env.MAIL_PASSWORD } : undefined });
  await transport.sendMail({
    from: process.env.MAIL_FROM || "Scrypt <hello@scrypt.local>", to, subject: "Reset your Scrypt password",
    text: `Hello ${name}, use this link to choose a new Scrypt password: ${url}. This link expires in 30 minutes. If you did not request this, ignore this email.`,
    html: `${brand}<h1 style="font-size:24px">Reset your password</h1><p>Hello ${escapeHtml(name)},</p><p>Use the button below to choose a new password. This link expires in 30 minutes.</p><p style="text-align:center;margin:32px"><a href="${url}" style="background:#246b5a;color:white;text-decoration:none;padding:14px 26px;border-radius:8px;font-weight:bold">Choose a new password</a></p><p>If you did not request a password reset, you can ignore this message.</p></div>`
  });
}

export async function sendPasswordChangedEmail(to: string, name: string) {
  const changedAt = new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
  const transport = nodemailer.createTransport({ host: process.env.MAIL_HOST || "localhost", port: Number(process.env.MAIL_PORT || 1025), secure: false, auth: process.env.MAIL_USER ? { user: process.env.MAIL_USER, pass: process.env.MAIL_PASSWORD } : undefined });
  await transport.sendMail({
    from: process.env.MAIL_FROM || "Scrypt <hello@scrypt.local>", to, subject: "Your Scrypt password was changed",
    text: `Hello ${name}, your Scrypt password was changed on ${changedAt} UTC. If you did not make this change, use Forgot password on the sign-in page and contact the Scrypt administrator.`,
    html: `${brand}<h1 style="font-size:24px">Your password was changed</h1><p>Hello ${escapeHtml(name)},</p><p>Your Scrypt password was changed on ${escapeHtml(changedAt)} UTC.</p><p>If you did not make this change, use the Forgot password option on the sign-in page and contact the Scrypt administrator.</p></div>`
  });
}

export async function sendAdminInvite(to: string, token: string) {
  const url = `${process.env.APP_URL || "http://localhost:3000"}/admin/accept-invite?token=${encodeURIComponent(token)}`;
  const transport = nodemailer.createTransport({ host: process.env.MAIL_HOST || "localhost", port: Number(process.env.MAIL_PORT || 1025), secure: false, auth: process.env.MAIL_USER ? { user: process.env.MAIL_USER, pass: process.env.MAIL_PASSWORD } : undefined });
  await transport.sendMail({ from: process.env.MAIL_FROM || "Scrypt <hello@scrypt.local>", to, subject: "Scrypt administrator invitation", text: `Accept your Scrypt admin invitation: ${url}`, html: `${brand}<h1>Administrator invitation</h1><p>You have been invited to administer Scrypt.</p><p><a href="${url}">Accept invitation</a></p></div>` });
}

function escapeHtml(s: string) { return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)); }
