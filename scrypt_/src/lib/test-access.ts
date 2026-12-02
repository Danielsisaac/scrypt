export function isDevelopmentTestEmail(email: string) {
  const configuredEmail = process.env.DEV_TEST_EMAIL?.trim().toLowerCase();
  return process.env.NODE_ENV !== "production" && Boolean(configuredEmail) && email.trim().toLowerCase() === configuredEmail;
}
