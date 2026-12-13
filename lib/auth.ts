import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";

const googleEnabled = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
);

// Origin được phép gọi API đăng nhập ngoài BETTER_AUTH_URL (vd. tunnel khi dev)
const trustedOrigins = [
  ...(process.env.TRUSTED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  ...(process.env.NODE_ENV === "development"
    ? ["https://*.trycloudflare.com", "https://*.ngrok-free.app", "https://*.ngrok.app"]
    : []),
];

export const auth = betterAuth({
  trustedOrigins,
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
  },
  socialProviders: googleEnabled
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        },
      }
    : undefined,
  session: {
    expiresIn: 60 * 60 * 24 * 60, // 60 ngày: nhóm nhỏ, ít khi phải đăng nhập lại
    updateAge: 60 * 60 * 24,
  },
  plugins: [nextCookies()],
});

export const isGoogleEnabled = googleEnabled;
