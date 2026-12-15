// Giữ giống mobile/src/lib/skills.ts
export const SKILLS = ["vocab", "listening", "speaking", "reading", "writing", "grammar"] as const;
export type Skill = (typeof SKILLS)[number];

export const REACTION_EMOJIS = ["🔥", "👏", "😮", "💪", "❤️"] as const;
