export const listVisibilityOptions = [
  { value: "public", label: "Anyone — Public list" },
  { value: "unlisted", label: "Anyone with share link" },
  { value: "following", label: "People you follow, with share link" },
  { value: "private", label: "You (private list)" },
] as const;

export type ListVisibility =
  (typeof listVisibilityOptions)[number]["value"];

export const listDisplayModes = [
  { value: "rows", label: "List view" },
  { value: "grid", label: "Grid view" },
] as const;

export type ListDisplayMode = (typeof listDisplayModes)[number]["value"];

export const listSortOptions = [
  { value: "manual", label: "Added order" },
  { value: "title_asc", label: "Book Name (A-Z)" },
  { value: "release_newest", label: "Release Date (Newest First)" },
  { value: "release_oldest", label: "Release Date (Oldest First)" },
  { value: "rating_high", label: "Your Rating (High to Low)" },
  { value: "rating_low", label: "Your Rating (Low to High)" },
  { value: "average_high", label: "Average Rating (High to Low)" },
  { value: "average_low", label: "Average Rating (Low to High)" },
] as const;

export type ListSortOrder = (typeof listSortOptions)[number]["value"];
export type LegacyListSortOrder =
  | "diary_newest"
  | "diary_oldest"
  | "length_shortest"
  | "length_longest";
export type StoredListSortOrder = ListSortOrder | LegacyListSortOrder;

export type SortableListStory = {
  position: number;
  title: string;
  diary_date: string | null;
  release_year: number | null;
  owner_rating: number | null;
  average_rating: number;
  story_length: number | null;
};

function compareNullable<T>(
  left: T | null,
  right: T | null,
  direction: number,
  compare: (a: T, b: T) => number
) {
  if (left === null) return right === null ? 0 : 1;
  if (right === null) return -1;
  return direction * compare(left, right);
}

export function sortListStories<T extends SortableListStory>(
  stories: T[],
  order: ListSortOrder | LegacyListSortOrder
): T[] {
  const sorted = [...stories];
  const numberCompare = (left: number, right: number) => left - right;

  switch (order) {
    case "title_asc":
      return sorted.sort((a, b) => a.title.localeCompare(b.title));
    case "release_newest":
      return sorted.sort((a, b) =>
        compareNullable(a.release_year, b.release_year, -1, numberCompare)
      );
    case "release_oldest":
      return sorted.sort((a, b) =>
        compareNullable(a.release_year, b.release_year, 1, numberCompare)
      );
    case "rating_high":
      return sorted.sort((a, b) =>
        compareNullable(a.owner_rating, b.owner_rating, -1, numberCompare)
      );
    case "rating_low":
      return sorted.sort((a, b) =>
        compareNullable(a.owner_rating, b.owner_rating, 1, numberCompare)
      );
    case "average_high":
      return sorted.sort((a, b) => b.average_rating - a.average_rating);
    case "average_low":
      return sorted.sort((a, b) => a.average_rating - b.average_rating);
    case "manual":
      return sorted.sort((a, b) => a.position - b.position);
    case "diary_newest":
      return sorted.sort((a, b) =>
        compareNullable(a.diary_date, b.diary_date, -1, (x, y) =>
          x.localeCompare(y)
        )
      );
    case "diary_oldest":
      return sorted.sort((a, b) =>
        compareNullable(a.diary_date, b.diary_date, 1, (x, y) =>
          x.localeCompare(y)
        )
      );
    case "length_shortest":
      return sorted.sort((a, b) =>
        compareNullable(a.story_length, b.story_length, 1, numberCompare)
      );
    case "length_longest":
      return sorted.sort((a, b) =>
        compareNullable(a.story_length, b.story_length, -1, numberCompare)
      );
  }
}

export function isListVisibility(value: string): value is ListVisibility {
  return listVisibilityOptions.some((option) => option.value === value);
}

export function isListDisplayMode(value: string): value is ListDisplayMode {
  return listDisplayModes.some((option) => option.value === value);
}

export function isListSortOrder(value: string): value is ListSortOrder {
  return listSortOptions.some((option) => option.value === value);
}

export function isLegacyCompatibleListOptions(
  visibility: ListVisibility,
  isRanked: boolean,
  displayMode: ListDisplayMode,
  sortOrder: ListSortOrder
): boolean {
  return (
    (visibility === "public" || visibility === "private") &&
    !isRanked &&
    displayMode === "grid" &&
    sortOrder === "manual"
  );
}

export function isStoredListSortOrder(
  value: string
): value is StoredListSortOrder {
  return (
    isListSortOrder(value) ||
    value === "diary_newest" ||
    value === "diary_oldest" ||
    value === "length_shortest" ||
    value === "length_longest"
  );
}
