export type ReactionType = "heart" | "sad" | "funny" | "angry";
export type ReactionCounts = Record<ReactionType, number>;

export const reactionOptions: {
  type: ReactionType;
  emoji: string;
  label: string;
}[] = [
  { type: "heart", emoji: "❤️", label: "Heart" },
  { type: "sad", emoji: "😢", label: "Sad" },
  { type: "funny", emoji: "😂", label: "Funny" },
  { type: "angry", emoji: "😡", label: "Angry" },
];

export const noReactions: ReactionCounts = {
  heart: 0,
  sad: 0,
  funny: 0,
  angry: 0,
};

export const isReactionType = (value: string): value is ReactionType =>
  reactionOptions.some(({ type }) => type === value);

// Totals per review or comment, plus the reader's own choice.
export function summarizeReactions(
  rows: { targetId: string; userId: string; type: string }[],
  readerId: string
) {
  const byTarget = new Map<
    string,
    { counts: ReactionCounts; mine: ReactionType | null }
  >();

  for (const { targetId, userId, type } of rows) {
    if (!isReactionType(type)) continue;

    const summary = byTarget.get(targetId) ?? {
      counts: { ...noReactions },
      mine: null,
    };
    summary.counts[type] += 1;
    if (userId === readerId) summary.mine = type;
    byTarget.set(targetId, summary);
  }

  return byTarget;
}
