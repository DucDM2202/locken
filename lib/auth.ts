import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer } from "better-auth/plugins";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { deleteUserUploads } from "@/lib/storage";

const googleEnabled = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
);

// Origin được phép gọi API đăng nhập ngoài BETTER_AUTH_URL (app native không gửi Origin nên không cần)
const trustedOrigins = (process.env.TRUSTED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);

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
  user: {
    // Google Play bắt buộc app có tài khoản phải cho xoá tài khoản ngay trong app.
    // DB tự xoá dây chuyền (checkins, reactions, group_members); ảnh trên đĩa xoá ở đây.
    deleteUser: {
      enabled: true,
      afterDelete: async (u) => {
        await deleteUserUploads(u.id).catch((e) => console.error("[deleteUser] uploads", e));
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 60, // 60 ngày: nhóm nhỏ, ít khi phải đăng nhập lại
    updateAge: 60 * 60 * 24,
  },
  // bearer: app gửi "Authorization: Bearer <token>" thay cho cookie
  plugins: [bearer()],
});

export const isGoogleEnabled = googleEnabled;
