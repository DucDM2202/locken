export const SKILLS = ["vocab", "listening", "speaking", "reading", "writing", "grammar"] as const;
export type Skill = (typeof SKILLS)[number];

export const SKILL_LABELS: Record<Skill, { label: string; emoji: string }> = {
  vocab: { label: "Từ vựng", emoji: "📚" },
  listening: { label: "Nghe", emoji: "🎧" },
  speaking: { label: "Nói", emoji: "🗣️" },
  reading: { label: "Đọc", emoji: "📖" },
  writing: { label: "Viết", emoji: "✍️" },
  grammar: { label: "Ngữ pháp", emoji: "🧩" },
};

export const MINUTE_OPTIONS = [10, 20, 30, 45, 60] as const;
export const REACTION_EMOJIS = ["🔥", "👏", "😮", "💪", "❤️"] as const;
