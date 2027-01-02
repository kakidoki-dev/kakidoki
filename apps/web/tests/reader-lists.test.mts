import assert from "node:assert/strict";
import test from "node:test";
import {
  isLegacyCompatibleListOptions,
  listSortOptions,
  sortListStories,
} from "../src/lib/reader-lists.ts";

const stories = [
  {
    position: 2,
    title: "Beta",
    diary_date: "2026-03-01",
    release_year: 2020,
    owner_rating: 3,
    average_rating: 4.2,
    story_length: 12,
  },
  {
    position: 1,
    title: "Alpha",
    diary_date: null,
    release_year: 2024,
    owner_rating: null,
    average_rating: 4.8,
    story_length: null,
  },
  {
    position: 3,
    title: "Gamma",
    diary_date: "2026-05-01",
    release_year: 2018,
    owner_rating: 5,
    average_rating: 3.9,
    story_length: 24,
  },
];

test("list sorting respects manual ranks and selected criteria", () => {
  assert.deepEqual(
    sortListStories(stories, "manual").map((story) => story.title),
    ["Alpha", "Beta", "Gamma"]
  );
  assert.deepEqual(
    sortListStories(stories, "rating_high").map((story) => story.title),
    ["Gamma", "Beta", "Alpha"]
  );
  assert.deepEqual(
    sortListStories(stories, "title_asc").map((story) => story.title),
    ["Alpha", "Beta", "Gamma"]
  );
});

test("list sorting keeps stories without optional values at the end", () => {
  assert.deepEqual(
    sortListStories(stories, "release_newest").map((story) => story.title),
    ["Alpha", "Beta", "Gamma"]
  );
  assert.deepEqual(
    listSortOptions.map((option) => option.value),
    [
      "manual",
      "title_asc",
      "release_newest",
      "release_oldest",
      "rating_high",
      "rating_low",
      "average_high",
      "average_low",
    ]
  );
});

test("book name sort puts Blue Lock before titles starting with H and S", () => {
  const titles = [
    { ...stories[0], title: "Haikyu!!" },
    { ...stories[1], title: "Solo Leveling" },
    { ...stories[2], title: "Blue Lock" },
  ];

  assert.deepEqual(
    sortListStories(titles, "title_asc").map((story) => story.title),
    ["Blue Lock", "Haikyu!!", "Solo Leveling"]
  );
});

test("legacy list saving only allows settings represented by the old schema", () => {
  assert.equal(
    isLegacyCompatibleListOptions("private", false, "grid", "manual"),
    true
  );
  assert.equal(
    isLegacyCompatibleListOptions("following", false, "grid", "manual"),
    false
  );
  assert.equal(
    isLegacyCompatibleListOptions("public", true, "grid", "manual"),
    false
  );
  assert.equal(
    isLegacyCompatibleListOptions("public", false, "rows", "manual"),
    false
  );
  assert.equal(
    isLegacyCompatibleListOptions("public", false, "grid", "title_asc"),
    false
  );
});
