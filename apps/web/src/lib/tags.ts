// The database accepts only these values (see the media_tag_votes migration).
export const tagGroups = [
  {
    title: "Mood",
    tags: [
      ["mood:cozy", "Cozy"],
      ["mood:funny", "Funny"],
      ["mood:romantic", "Romantic"],
      ["mood:adventurous", "Adventurous"],
      ["mood:emotional", "Emotional"],
      ["mood:tense", "Tense"],
      ["mood:dark", "Dark"],
    ],
  },
  {
    title: "Pace",
    tags: [
      ["pace:slow", "Slow"],
      ["pace:medium", "Medium pace"],
      ["pace:fast", "Fast"],
    ],
  },
  {
    title: "Content warnings",
    tags: [
      ["warning:gore", "Gore"],
      ["warning:violence", "Violence"],
      ["warning:sexual_content", "Sexual content"],
      ["warning:sexual_violence", "Sexual violence"],
      ["warning:abuse", "Abuse"],
      ["warning:self_harm", "Self-harm or suicide"],
      ["warning:death", "Character death"],
    ],
  },
] as const;

export const warningGroup = tagGroups[2];

const labels = new Map<string, string>(
  tagGroups.flatMap((group) => group.tags.map(([tag, label]) => [tag, label]))
);

export const tagLabel = (tag: string) => labels.get(tag) ?? tag;

// Accepts one or many values from an address or a form and drops unknown ones.
export function cleanTags(value: unknown, prefix = ""): string[] {
  const values = Array.isArray(value) ? value : [value];

  return [
    ...new Set(
      values.filter(
        (tag): tag is string =>
          typeof tag === "string" && labels.has(tag) && tag.startsWith(prefix)
      )
    ),
  ];
}
