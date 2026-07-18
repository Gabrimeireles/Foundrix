export const REFRESH_COOKIE_NAME = "foundrix_refresh";

export const refreshCookieOptions = (expiresAt: Date) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  expires: expiresAt,
  path: "/auth"
});
