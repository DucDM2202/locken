import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { SKILLS } from "../lib/skills";

export { SKILLS, type Skill } from "../lib/skills";

/** Ngày hiện tại theo giờ Việt Nam, tính trong Postgres (không tin giờ client). */
export const VN_TODAY = sql`(now() at time zone 'Asia/Ho_Chi_Minh')::date`;

// ---------- Bảng của Better Auth ----------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  /** Ảnh đại diện tự chụp: đường dẫn trong UPLOAD_DIR (chỉ trả qua /api/avatars/[userId]) */
  avatarPath: text("avatar_path"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

// ---------- Bảng của app ----------

export const groups = pgTable("groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  inviteCode: text("invite_code").notNull().unique(),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const groupMembers = pgTable(
  "group_members",
  {
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["owner", "member"] }).notNull().default("member"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.groupId, t.userId] }),
    index("group_members_user_idx").on(t.userId),
  ],
);

export const skillEnum = pgEnum("skill", SKILLS);

export const checkins = pgTable(
  "checkins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    studyDate: date("study_date").notNull().default(VN_TODAY),
    photoPath: text("photo_path").notNull(),
    thumbPath: text("thumb_path").notNull(),
    caption: text("caption"),
    skill: skillEnum("skill").notNull(),
    minutes: integer("minutes"),
    voicePath: text("voice_path"),
    voiceSeconds: integer("voice_seconds"),
    // Video ngắn (tuỳ chọn, ≤ 5 giây) thay cho ảnh tĩnh; photo_path vẫn là ảnh bìa do app cắt từ video.
    // Video cũ quá VIDEO_RETENTION_DAYS bị xoá (đặt lại null), chỉ còn ảnh bìa.
    videoPath: text("video_path"),
    videoSeconds: integer("video_seconds"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("checkins_user_date_idx").on(t.userId, t.studyDate),
    index("checkins_created_idx").on(t.createdAt),
    check("checkins_caption_len", sql`char_length(${t.caption}) <= 40`),
    check("checkins_minutes_range", sql`${t.minutes} between 1 and 300`),
    check("checkins_voice_seconds_range", sql`${t.voiceSeconds} between 1 and 60`),
    check("checkins_video_seconds_range", sql`${t.videoSeconds} between 1 and 5`),
    index("checkins_video_idx").on(t.createdAt).where(sql`${t.videoPath} is not null`),
  ],
);

export const reactions = pgTable(
  "reactions",
  {
    checkinId: uuid("checkin_id")
      .notNull()
      .references(() => checkins.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    emoji: text("emoji").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.checkinId, t.userId, t.emoji] })],
);

/**
 * "Chọc" bạn chưa học hôm nay. Chỉ hiện trong app (không push): người nhận thấy khi mở app.
 * Mỗi người chỉ chọc một người một lần mỗi ngày trong một nhóm.
 */
export const nudges = pgTable(
  "nudges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    fromUserId: text("from_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    toUserId: text("to_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    studyDate: date("study_date").notNull().default(VN_TODAY),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("nudges_once_per_day").on(t.groupId, t.fromUserId, t.toUserId, t.studyDate),
    index("nudges_to_date_idx").on(t.toUserId, t.studyDate),
  ],
);

/** Bình luận công khai dưới một check-in: ai xem được check-in thì bình luận được. */
export const comments = pgTable(
  "comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    checkinId: uuid("checkin_id")
      .notNull()
      .references(() => checkins.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("comments_checkin_idx").on(t.checkinId, t.createdAt),
    check("comments_body_len", sql`char_length(${t.body}) between 1 and 200`),
  ],
);

/**
 * Tin nhắn riêng giữa hai người chung nhóm ("trả lời riêng" một ảnh như Locket).
 * checkinId: ảnh được trả lời (nếu có); ảnh bị xoá thì tin nhắn vẫn còn.
 */
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fromUserId: text("from_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    toUserId: text("to_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    checkinId: uuid("checkin_id").references(() => checkins.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (t) => [
    index("messages_to_unread_idx").on(t.toUserId, t.readAt),
    index("messages_pair_idx").on(t.fromUserId, t.toUserId, t.createdAt),
    check("messages_body_len", sql`char_length(${t.body}) between 1 and 500`),
  ],
);
