export const SKILLS = ["vocab", "listening", "speaking", "reading", "writing", "grammar"] as const;
export type Skill = (typeof SKILLS)[number];

export const SKILL_LABELS: Record<Skill, { label: string; emoji: string }> = {
  vocab: { label: "Vocabulary", emoji: "📚" },
  listening: { label: "Listening", emoji: "🎧" },
  speaking: { label: "Speaking", emoji: "🗣️" },
  reading: { label: "Reading", emoji: "📖" },
  writing: { label: "Writing", emoji: "✍️" },
  grammar: { label: "Grammar", emoji: "🧩" },
};

export const MINUTE_OPTIONS = [10, 20, 30, 45, 60] as const;
export const REACTION_EMOJIS = ["🔥", "👏", "😮", "💪", "❤️"] as const;
