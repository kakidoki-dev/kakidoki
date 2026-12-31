// Pure helpers for the profile page, so they can be unit tested directly.

export type ProfileReading = {
  shared: boolean;
  yearly_goal: number | null;
  chapters: number;
  completed: number;
  completed_this_year: number;
  types: Record<string, number>;
  mood: string | null;
  pace: string | null;
  current: {
    title: string;
    slug: string;
    cover_url: string | null;
    current_chapter: number;
    total_chapters: number | null;
  }[];
  finished: { title: string; slug: string; completed_at: string }[];
};

const typeNames: Record<string, string> = {
  manga: "manga",
  manhwa: "manhwa",
  manhua: "manhua",
  light_novel: "light novels",
};

const paceNames: Record<string, string> = {
  "pace:slow": "slow-paced",
  "pace:medium": "medium-paced",
  "pace:fast": "fast-paced",
};

// "Mostly dark, slow-paced manhwa". Says nothing until there is enough to go on.
export function tasteSummary(
  reading: Pick<ProfileReading, "types" | "mood" | "pace">
): string | null {
  const types = Object.entries(reading.types).sort(
    ([a, x], [b, y]) => y - x || a.localeCompare(b)
  );
  const total = types.reduce((sum, [, count]) => sum + count, 0);
  if (total < 3) return null;

  const name = (type: string) => typeNames[type] ?? type.replaceAll("_", " ");
  const words = [
    reading.mood?.replace("mood:", ""),
    reading.pace ? paceNames[reading.pace] : undefined,
  ].filter(Boolean);
  const feel = words.length > 0 ? `${words.join(", ")} ` : "";

  return types.length === 1 || types[0][1] > total / 2
    ? `Mostly ${feel}${name(types[0][0])}`
    : `A mix of ${feel}${name(types[0][0])} and ${name(types[1][0])}`;
}

export type RatingBar = { stars: number; count: number };

export function ratingBars(ratings: number[]): RatingBar[] {
  return Array.from({ length: 10 }, (_, index) => {
    const stars = (index + 1) / 2;
    return { stars, count: ratings.filter((r) => r === stars).length };
  });
}

export type Badge = { name: string; hint: string; earned: boolean };

// Leaves out whatever this visitor isn't allowed to know about.
export function profileBadges({
  reading,
  reviews,
  lists,
}: {
  reading: Pick<ProfileReading, "chapters" | "completed"> | null;
  reviews: number | null;
  lists: number;
}): Badge[] {
  const badge = (name: string, hint: string, value: number, needed: number) => ({
    name,
    hint,
    earned: value >= needed,
  });

  return [
    ...(reviews === null
      ? []
      : [
          badge("First review", "Write a review", reviews, 1),
          badge("Critic", "Write 10 reviews", reviews, 10),
        ]),
    ...(reading === null
      ? []
      : [
          badge("First finish", "Finish a story", reading.completed, 1),
          badge("Finisher", "Finish 10 stories", reading.completed, 10),
          badge("Page turner", "Read 100 chapters", reading.chapters, 100),
          badge("Bookworm", "Read 1,000 chapters", reading.chapters, 1000),
        ]),
    badge("Curator", "Make a public list", lists, 1),
  ];
}
